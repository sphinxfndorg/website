import type { UserRole } from '../types/spx';
import { portalRequest } from './portalApi';

export interface PortalUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  investorId: string | null;
}

export const portalAuth = {
  login: (email: string, password: string) =>
    portalRequest<{ user: PortalUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  current: () => portalRequest<{ user: PortalUser }>('/api/auth/me'),
  logout: () => portalRequest<{ ok: true }>('/api/auth/logout', { method: 'POST' }),
  acceptLink: (path: '/api/auth/invites/accept' | '/api/auth/password-reset/accept', token: string, password: string) =>
    portalRequest<{ ok: true; user: PortalUser }>(path, { method: 'POST', body: JSON.stringify({ token, password }) }),
  changePassword: (currentPassword: string, newPassword: string) =>
    portalRequest<{ ok: true }>('/api/auth/password/change', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
};
