import type { UserRole } from '../types/spx';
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
  bootstrapAdmin: (idToken: string, setupToken: string) =>
    portalRequest<{ secret: string; otpauthUrl: string; expiresIn: number }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ setupToken }),
    }),
  startAdminEnrollment: (idToken: string, setupToken: string) =>
    portalRequest<{ secret: string; otpauthUrl: string; expiresIn: number }>('/api/auth/admin/mfa/enroll/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ setupToken }),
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
    portalRequest<{ ok: true; csrfToken: string }>('/api/auth/admin/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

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
