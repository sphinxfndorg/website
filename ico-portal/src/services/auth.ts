import type { UserRole } from '../types/spx';
import type { AuthenticationResponseJSON, PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON, RegistrationResponseJSON } from '@simplewebauthn/browser';
import { portalRequest } from './portalApi';
import { firebaseSignOut } from './firebase';

export interface PortalUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  investorId: string | null;
  authLevel?: string;
  recoveryCodesRemaining?: number;
  recoveryCodesRotationRequired?: boolean;
}

export interface SessionEstablishResponse {
  user?: PortalUser;
  mfaRequired?: boolean;
  passphraseRequired?: boolean;
  flowStep?: string;
  expiresIn?: number;
}

export const portalAuth = {
  establish: (idToken: string) =>
    portalRequest<SessionEstablishResponse>('/api/auth/session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({}),
    }),
  activateAdminEnrollment: (code: string) =>
    portalRequest<{ ok: true; recoveryCodes: string[]; entropyBits?: number }>('/api/auth/admin/mfa/enroll/activate', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  regenerateAdminRecoveryCodes: (code: string) =>
    portalRequest<{ ok: true; recoveryCodes: string[]; pepperVersion: string; entropyBits: number }>(
      '/api/auth/admin/mfa/recovery-codes/regenerate',
      { method: 'POST', body: JSON.stringify({ code }) }
    ),
  completeAdminMfa: (code: string) =>
    portalRequest<{ ok: true; csrfToken?: string; passkeyRequired?: boolean }>('/api/auth/admin/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  verifyOwnerPassphrase: (passphrase: string) =>
    portalRequest<{ ok: true; mfaRequired: true }>('/api/auth/admin/passphrase/verify', {
      method: 'POST',
      body: JSON.stringify({ passphrase }),
    }),
  ownerRegisterStart: (idToken: string) =>
    portalRequest<{ flowStep: string; passphrase?: string; email: string; secret?: string; otpauthUrl?: string; existingAuthenticator?: boolean; recoveryCodes?: string[]; enrolledPasskeys?: number; requiredPasskeys?: number }>('/api/auth/owner/register/start', {
      method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: JSON.stringify({}),
    }),
  ownerRegisterVerifyPassphrase: (passphrase: string, downloaded: boolean) =>
    portalRequest<{ registered?: boolean; loginRequired?: boolean; flowStep?: string; secret?: string; otpauthUrl?: string; existingAuthenticator?: boolean }>('/api/auth/owner/register/passphrase/verify', {
      method: 'POST', body: JSON.stringify({ passphrase, downloaded }),
    }),
  ownerRegisterVerifyTotp: (code: string) =>
    portalRequest<{ flowStep: 'codes_pending'; recoveryCodes: string[] }>('/api/auth/owner/register/totp/verify', {
      method: 'POST', body: JSON.stringify({ code }),
    }),
  ownerRegisterComplete: (downloaded: boolean, confirmed: boolean) =>
    portalRequest<{ registered?: boolean; loginRequired?: boolean; flowStep?: 'passkeys_pending'; enrolledPasskeys?: number; requiredPasskeys?: number }>('/api/auth/owner/register/complete', {
      method: 'POST', body: JSON.stringify({ downloaded, confirmed }),
    }),
  ownerRegisterPasskeyOptions: () => portalRequest<{ challengeId: string; options: PublicKeyCredentialCreationOptionsJSON }>('/api/auth/owner/register/passkeys/options', { method: 'POST', body: JSON.stringify({}) }),
  ownerRegisterPasskeyVerify: (challengeId: string, credential: RegistrationResponseJSON, label: string) =>
    portalRequest<{ ok: true; enrolledPasskeys: number; requiredPasskeys: 2 }>('/api/auth/owner/register/passkeys/verify', { method: 'POST', body: JSON.stringify({ challengeId, credential, label }) }),
  ownerLoginPasskeyOptions: () => portalRequest<{ challengeId: string; options: PublicKeyCredentialRequestOptionsJSON | PublicKeyCredentialCreationOptionsJSON; passkeyEnrollmentRequired: boolean; enrolledPasskeys: number; requiredPasskeys: 2 }>('/api/auth/owner/login/passkey/options', { method: 'POST', body: JSON.stringify({}) }),
  ownerLoginPasskeyVerify: (challengeId: string, credential: AuthenticationResponseJSON | RegistrationResponseJSON, label = 'Owner passkey') =>
    portalRequest<{ ok?: true; user?: PortalUser; csrfToken?: string; passkeyEnrollmentRequired?: boolean; enrolledPasskeys?: number; requiredPasskeys?: number }>('/api/auth/owner/login/passkey/verify', { method: 'POST', body: JSON.stringify({ challengeId, credential, label }) }),
  ownerRecoveryRequest: (idToken: string) => portalRequest<{ id: string; status: 'held'; holdHours: 24; unlockAfter: string }>('/api/auth/owner/recovery/request', { method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: JSON.stringify({}) }),
  ownerRecoveryComplete: (idToken: string, id: string) => portalRequest<{ ok: true; reRegistrationRequired: true }>('/api/auth/owner/recovery/complete', { method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ id }) }),

  // Investor 4-step registration (strict server state machine)
  investorRegisterStart: (idToken: string) =>
    portalRequest<{
      flowStep: 'passphrase_issued';
      passphrase: string;
      passphraseFingerprint: string;
      email: string;
      expiresIn: number;
    }>('/api/auth/investor/register/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({}),
    }),
  investorRegisterVerifyPassphrase: (passphrase: string, downloaded: boolean) =>
    portalRequest<{
      flowStep: 'totp_pending';
      secret: string;
      otpauthUrl: string;
      expiresIn: number;
    }>('/api/auth/investor/register/passphrase/verify', {
      method: 'POST',
      body: JSON.stringify({ passphrase, downloaded }),
    }),
  investorRegisterVerifyTotp: (code: string) =>
    portalRequest<{
      flowStep: 'codes_pending';
      recoveryCodes: string[];
      entropyBits: number;
      expiresIn: number;
    }>('/api/auth/investor/register/totp/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  investorRegisterComplete: (downloaded: boolean, confirmed: boolean) =>
    portalRequest<{
      ok: true;
      user: PortalUser;
      authLevel: string;
      authMethod: string;
      recoveryCodesRemaining: number;
    }>('/api/auth/investor/register/complete', {
      method: 'POST',
      body: JSON.stringify({ downloaded, confirmed }),
    }),

  // Investor 3-step login (Google -> 128-bit passphrase -> TOTP or recovery code replacing TOTP only)
  investorLoginStart: (idToken: string) =>
    portalRequest<SessionEstablishResponse>('/api/auth/investor/login/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({}),
    }),
  investorLoginPassphrase: (passphrase: string) =>
    portalRequest<{ flowStep: 'mfa_pending'; mfaRequired: true; expiresIn: number }>(
      '/api/auth/investor/login/passphrase',
      { method: 'POST', body: JSON.stringify({ passphrase }) }
    ),
  investorLoginMfa: (code: string, mode: 'totp' | 'recovery') =>
    portalRequest<{
      ok: true;
      user: PortalUser;
      authLevel: string;
      authMethod: 'totp' | 'recovery_code';
      recoveryCodesRemaining: number;
    }>('/api/auth/investor/login/mfa', {
      method: 'POST',
      body: JSON.stringify({ code, mode }),
    }),
  investorRegenerateRecoveryCodes: (code: string) =>
    portalRequest<{ ok: true; recoveryCodes: string[]; entropyBits: number }>(
      '/api/auth/investor/recovery-codes/regenerate',
      { method: 'POST', body: JSON.stringify({ code }) }
    ),
  investorRequestRecoveryHold: (idToken: string, reason: string) =>
    portalRequest<{ id: string; status: string; unlockAfter: string }>(
      '/api/auth/investor/recovery-hold',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ reason }),
      }
    ),

  current: () => portalRequest<{ user: PortalUser }>('/api/auth/me'),
  logout: async () => {
    const result = await portalRequest<{ ok: true }>('/api/auth/logout', { method: 'POST' });
    await firebaseSignOut();
    return result;
  },
};
