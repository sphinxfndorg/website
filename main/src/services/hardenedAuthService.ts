import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import type { User } from 'firebase/auth';
import { hardenedFetch, setHardenedSessionToken } from '../lib/hardenedAuthSession';

export interface HardenedAuthStatus {
  enrolled: boolean;
  sessionValid: boolean;
  isOwner: boolean;
  email: string;
  wordlist: 'english' | 'bahasa';
  passphraseFingerprint: string | null;
  remainingRecoveryCodes: number;
  sessionExpiresAt: string | null;
  sessionTtlMinutes: number;
  authMethod: string | null;
  passkeysCount: number;
}

export interface PasskeyItem {
  credentialId: string;
  label: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

async function requestJson<T>(
  user: User,
  path: string,
  method = 'GET',
  body?: unknown
): Promise<T> {
  const idToken = await user.getIdToken();
  const response = await hardenedFetch(path, idToken, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    csrfToken?: string;
  };
  if (typeof data.csrfToken === 'string' && data.csrfToken) {
    setHardenedSessionToken('', data.csrfToken);
  }
  if (!response.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data as T;
}

export function downloadTextFile(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const hardenedAuthService = {
  supportsPasskeys: () => browserSupportsWebAuthn(),

  getStatus: (user: User) =>
    requestJson<HardenedAuthStatus>(user, '/api/auth/hardened/status'),

  startPassphraseRegistration: (user: User, wordlist: 'english' | 'bahasa' = 'english') =>
    requestJson<{
      challengeId: string;
      passphrase: string;
      wordlist: 'english' | 'bahasa';
      passphraseFingerprint: string;
    }>(user, '/api/auth/hardened/register/passphrase', 'POST', { wordlist }),

  initTotpRegistration: (user: User, challengeId: string, passphrase: string) =>
    requestJson<{
      challengeId: string;
      secret: string;
      otpauthUrl: string;
      qrDataUrl: string;
    }>(user, '/api/auth/hardened/register/totp-init', 'POST', { challengeId, passphrase }),

  completeRegistration: (user: User, challengeId: string, code: string) =>
    requestJson<{
      sessionToken: string;
      expiresAt: string;
      sessionTtlMinutes: number;
      recoveryCodes: string[];
      passphraseFingerprint: string;
      isOwner: boolean;
    }>(user, '/api/auth/hardened/register/complete', 'POST', { challengeId, code }),

  loginVerify: (user: User, passphrase: string, code: string) =>
    requestJson<{
      sessionToken: string;
      expiresAt: string;
      sessionTtlMinutes: number;
      isOwner: boolean;
    }>(user, '/api/auth/hardened/login/verify', 'POST', { passphrase, code }),

  loginRecovery: (user: User, passphrase: string, recoveryCode: string) =>
    requestJson<{
      sessionToken: string;
      expiresAt: string;
      sessionTtlMinutes: number;
      remainingRecoveryCodes: number;
      isOwner: boolean;
    }>(user, '/api/auth/hardened/login/recovery', 'POST', { passphrase, recoveryCode }),

  startPassphraseRecovery: (
    user: User,
    code: string,
    recoveryCode: string,
    wordlist?: 'english' | 'bahasa'
  ) =>
    requestJson<{
      challengeId: string;
      passphrase: string;
      wordlist: 'english' | 'bahasa';
      passphraseFingerprint: string;
      holdId?: string;
      eligibleAt?: string;
    }>(user, '/api/auth/hardened/recover/passphrase/start', 'POST', {
      code,
      recoveryCode,
      wordlist,
    }),

  confirmPassphraseRecovery: (user: User, challengeId: string) =>
    requestJson<{
      sessionToken: string;
      csrfToken?: string;
      expiresAt: string;
      passphraseFingerprint: string;
    }>(user, '/api/auth/hardened/recover/passphrase/confirm', 'POST', { challengeId }),

  startLostFactorHold: (user: User, reason: string) =>
    requestJson<{ holdId: string; status: string; eligibleAt: string }>(
      user,
      '/api/auth/hardened/recover/lost-factors',
      'POST',
      { reason }
    ),

  cancelLostFactorHold: (user: User, holdId: string) =>
    requestJson<{ ok: boolean; status: string }>(
      user,
      '/api/auth/hardened/recover/lost-factors/cancel',
      'POST',
      { holdId }
    ),

  completeLostFactorHold: (user: User, holdId: string) =>
    requestJson<{ ok: boolean; status: string }>(
      user,
      '/api/auth/hardened/recover/lost-factors/complete',
      'POST',
      { holdId }
    ),

  regenerateRecoveryCodes: (user: User, code: string) =>
    requestJson<{ recoveryCodes: string[] }>(
      user,
      '/api/auth/hardened/recovery-codes/regenerate',
      'POST',
      { code }
    ),

  startPassphraseRotation: (user: User, code: string) =>
    requestJson<{
      challengeId: string;
      passphrase: string;
      passphraseFingerprint: string;
    }>(user, '/api/auth/hardened/passphrase/rotate/start', 'POST', { code }),

  confirmPassphraseRotation: (user: User, challengeId: string) =>
    requestJson<{
      sessionToken: string;
      expiresAt: string;
      passphraseFingerprint: string;
    }>(user, '/api/auth/hardened/passphrase/rotate/confirm', 'POST', { challengeId }),

  startTotpRotation: (user: User, passphrase: string, code: string) =>
    requestJson<{
      challengeId: string;
      secret: string;
      otpauthUrl: string;
      qrDataUrl: string;
    }>(user, '/api/auth/hardened/totp/rotate/start', 'POST', { passphrase, code }),

  confirmTotpRotation: (user: User, challengeId: string, code: string) =>
    requestJson<{ sessionToken: string; expiresAt: string }>(
      user,
      '/api/auth/hardened/totp/rotate/confirm',
      'POST',
      { challengeId, code }
    ),

  logout: (user: User) =>
    requestJson<{ ok: boolean }>(user, '/api/auth/hardened/logout', 'POST', {}),

  logoutAll: (user: User) =>
    requestJson<{ ok: boolean }>(user, '/api/auth/hardened/logout-all', 'POST', {}),

  listPasskeys: (user: User) =>
    requestJson<{ credentials: PasskeyItem[] }>(user, '/api/auth/hardened/webauthn/credentials'),

  async registerPasskey(user: User, label: string): Promise<PasskeyItem> {
    const { options, challengeId } = await requestJson<{
      options: Parameters<typeof startRegistration>[0]['optionsJSON'];
      challengeId: string;
    }>(user, '/api/auth/hardened/webauthn/register/options', 'POST', {});
    const attResp = await startRegistration({ optionsJSON: options });
    const verified = await requestJson<{ credential: PasskeyItem }>(
      user,
      '/api/auth/hardened/webauthn/register/verify',
      'POST',
      { challengeId, response: attResp, label }
    );
    return verified.credential;
  },

  deletePasskey: (user: User, credentialId: string) =>
    requestJson<{ ok: boolean }>(
      user,
      `/api/auth/hardened/webauthn/credentials/${encodeURIComponent(credentialId)}`,
      'DELETE'
    ),

  async authenticateWithPasskey(user: User) {
    const { options, challengeId } = await requestJson<{
      options: Parameters<typeof startAuthentication>[0]['optionsJSON'];
      challengeId: string;
    }>(user, '/api/auth/hardened/webauthn/auth/options', 'POST', {});
    const authResp = await startAuthentication({ optionsJSON: options });
    return requestJson<{
      sessionToken: string;
      expiresAt: string;
      sessionTtlMinutes: number;
      isOwner: boolean;
    }>(user, '/api/auth/hardened/webauthn/auth/verify', 'POST', {
      challengeId,
      response: authResp,
    });
  },

  getOwnerOverview: (user: User) =>
    requestJson<{
      ok: boolean;
      ownerEmail: string;
      authMethod: string;
      phishingResistant: boolean;
      sessionExpiresAt: string;
      storageMode: string;
    }>(user, '/api/auth/hardened/owner/overview'),
};
