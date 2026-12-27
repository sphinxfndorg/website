import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { parse as parseDomain } from 'tldts';
import type { Request } from 'express';
import {
  addPasskey,
  consumeChallengeOnce,
  createChallenge,
  getPasskeys,
  updatePasskeyCounter,
  webauthnUserHandle,
  type PasskeyRecord,
} from './hardenedAuthStore.js';

const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60_000;

const ALLOWED_TRANSPORTS = new Set(['usb', 'nfc', 'ble', 'hybrid', 'internal', 'cable', 'smart-card']);

export function resolveWebAuthnOriginAndRpId(req: Request): { origin: string; rpID: string } {
  const configuredOrigin = (process.env.APP_URL || process.env.ALLOWED_ORIGIN || '').trim();
  let origin: string;

  if (configuredOrigin) {
    const parsedConfigured = new URL(configuredOrigin);
    if (parsedConfigured.protocol !== 'https:' && parsedConfigured.hostname !== 'localhost' && parsedConfigured.hostname !== '127.0.0.1') {
      throw new Error('Configured WebAuthn origin must use HTTPS outside localhost.');
    }
    origin = parsedConfigured.origin;
  } else {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
    const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : 'localhost:3000';
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim().toLowerCase();
    const isLocal = safeHost.startsWith('localhost') || safeHost.startsWith('127.0.0.1');
    const safeProto = rawProto === 'https' || !isLocal ? 'https' : 'http';
    origin = `${safeProto}://${safeHost}`;
  }

  if (process.env.WEBAUTHN_RP_ID?.trim()) {
    return { origin, rpID: process.env.WEBAUTHN_RP_ID.trim() };
  }
  const hostname = new URL(origin).hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return { origin, rpID: hostname };
  }
  const parsed = parseDomain(hostname);
  return { origin, rpID: parsed.domain || hostname };
}

export async function createPasskeyRegistrationOptions(
  req: Request,
  uid: string,
  email: string
) {
  const { rpID } = resolveWebAuthnOriginAndRpId(req);
  const existing = getPasskeys(uid);
  const options = await generateRegistrationOptions({
    rpName: 'Sphinx Protocol',
    rpID,
    userID: webauthnUserHandle(uid),
    userName: email,
    attestationType: 'none',
    excludeCredentials: existing.map((cred) => ({
      id: cred.credentialId,
      transports: cred.transports as AuthenticatorTransport[] | undefined,
    })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  });

  const challenge = createChallenge(
    uid,
    'wa_reg',
    { expectedChallenge: options.challenge, rpID },
    WEBAUTHN_CHALLENGE_TTL_MS
  );
  return { options, challengeId: challenge.id };
}

export async function verifyAndStorePasskey(
  req: Request,
  uid: string,
  challengeId: string,
  response: RegistrationResponseJSON,
  label: string
): Promise<{ ok: true; passkey: PasskeyRecord } | { ok: false; error: string }> {
  const challenge = consumeChallengeOnce(challengeId, uid, 'wa_reg');
  if (!challenge) return { ok: false, error: 'Registration challenge expired or already used.' };
  if (!response || typeof response !== 'object' || !response.response || typeof response.response !== 'object') {
    return { ok: false, error: 'Invalid passkey registration payload.' };
  }

  const { origin, rpID } = resolveWebAuthnOriginAndRpId(req);
  try {
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: String(challenge.payload.expectedChallenge),
      expectedOrigin: origin,
      expectedRPID: String(challenge.payload.rpID || rpID),
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return { ok: false, error: 'Passkey verification failed.' };
    }

    const { credential, credentialDeviceType, credentialBackedUp, aaguid } =
      verification.registrationInfo;

    const transports = Array.isArray(response.response.transports)
      ? response.response.transports
          .filter((t): t is string => typeof t === 'string' && ALLOWED_TRANSPORTS.has(t))
          .slice(0, 8)
      : undefined;

    const record: PasskeyRecord = {
      credentialId: credential.id,
      publicKeyBase64Url: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      transports,
      label: label.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 64) || 'Security Passkey',
      aaguid,
      createdAt: new Date().toISOString(),
    };

    if (!addPasskey(uid, record)) {
      return { ok: false, error: 'Maximum of 10 passkeys already registered.' };
    }
    return { ok: true, passkey: record };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to verify passkey.' };
  }
}

export async function createPasskeyAuthOptions(req: Request, uid: string) {
  const { rpID } = resolveWebAuthnOriginAndRpId(req);
  const existing = getPasskeys(uid);
  if (existing.length === 0) {
    return { ok: false as const, error: 'No passkeys registered for this account.' };
  }
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: existing.map((cred) => ({
      id: cred.credentialId,
      transports: cred.transports as AuthenticatorTransport[] | undefined,
    })),
    userVerification: 'preferred',
  });

  const challenge = createChallenge(
    uid,
    'wa_auth',
    { expectedChallenge: options.challenge, rpID },
    WEBAUTHN_CHALLENGE_TTL_MS
  );
  return { ok: true as const, options, challengeId: challenge.id };
}

export async function verifyPasskeyAuth(
  req: Request,
  uid: string,
  challengeId: string,
  response: AuthenticationResponseJSON
): Promise<{ ok: true } | { ok: false; error: string }> {
  const challenge = consumeChallengeOnce(challengeId, uid, 'wa_auth');
  if (!challenge) return { ok: false, error: 'Authentication challenge expired or already used.' };
  if (!response || typeof response !== 'object' || typeof response.id !== 'string') {
    return { ok: false, error: 'Invalid passkey authentication payload.' };
  }

  const passkey = getPasskeys(uid).find((p) => p.credentialId === response.id);
  if (!passkey) return { ok: false, error: 'Passkey not recognized.' };

  const { origin, rpID } = resolveWebAuthnOriginAndRpId(req);
  try {
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: String(challenge.payload.expectedChallenge),
      expectedOrigin: origin,
      expectedRPID: String(challenge.payload.rpID || rpID),
      requireUserVerification: false,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKeyBase64Url, 'base64url')),
        counter: passkey.counter,
        transports: passkey.transports as AuthenticatorTransport[] | undefined,
      },
    });

    if (!verification.verified) return { ok: false, error: 'Passkey authentication failed.' };
    const newCounter = verification.authenticationInfo.newCounter;
    if (passkey.counter > 0 && newCounter <= passkey.counter) {
      return { ok: false, error: 'Passkey counter regression detected.' };
    }
    updatePasskeyCounter(uid, passkey.credentialId, newCounter);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Passkey authentication failed.' };
  }
}
