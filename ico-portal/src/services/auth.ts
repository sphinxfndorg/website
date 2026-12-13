import type { UserRole } from '../types/spx';
import { portalRequest } from './portalApi';
import { firebaseSignOut } from './firebase';

export interface PortalUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  investorId: string | null;
}

export const portalAuth = {
  establish: (idToken: string) => portalRequest<{ user: PortalUser; mfaRequired?: boolean }>('/api/auth/session', {
    method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: JSON.stringify({}),
  }),
  bootstrapAdmin: (idToken: string, setupToken: string) => portalRequest<{ secret: string; otpauthUrl: string; expiresIn: number }>('/api/auth/bootstrap-admin', {
    method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ setupToken }),
  }),
  startAdminEnrollment: (idToken: string, setupToken: string) => portalRequest<{ secret: string; otpauthUrl: string; expiresIn: number }>('/api/auth/admin/mfa/enroll/start', {
    method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ setupToken }),
  }),
  activateAdminEnrollment: (code: string) => portalRequest<{ ok: true; recoveryCodes: string[] }>('/api/auth/admin/mfa/enroll/activate', {
    method: 'POST', body: JSON.stringify({ code }),
  }),
  completeAdminMfa: (code: string) => portalRequest<{ ok: true; csrfToken: string }>('/api/auth/admin/mfa/verify', {
    method: 'POST', body: JSON.stringify({ code }),
  }),
  current: () => portalRequest<{ user: PortalUser }>('/api/auth/me'),
  logout: async () => { const result = await portalRequest<{ ok: true }>('/api/auth/logout', { method: 'POST' }); await firebaseSignOut(); return result; },
};
