import test from 'node:test';
import assert from 'node:assert/strict';
import { configuredSpifSiteDomain, portalEnvironment } from './environment.js';

test('production environment accepts only its configured production site domain', () => {
  assert.equal(configuredSpifSiteDomain({ APP_ENV: 'production', SPIF_SITE_DOMAIN: 'investor.sphinxfnd.org', PORTAL_ORIGIN: 'https://investor.sphinxfnd.org', PORTAL_ADMIN_DOMAIN: 'treasury.sphinxfnd.org' }), 'investor.sphinxfnd.org');
  assert.equal(configuredSpifSiteDomain({ APP_ENV: 'production', SPIF_SITE_DOMAIN: 'investor-staging.sphinxfnd.org', PORTAL_ORIGIN: 'https://investor.sphinxfnd.org', PORTAL_ADMIN_DOMAIN: 'treasury.sphinxfnd.org' }), null);
  assert.equal(configuredSpifSiteDomain({ APP_ENV: 'production', SPIF_SITE_DOMAIN: 'attacker.example', PORTAL_ORIGIN: 'https://investor.sphinxfnd.org', PORTAL_ADMIN_DOMAIN: 'treasury.sphinxfnd.org' }), null);
});

test('staging environment accepts only its distinct staging site domain and origin', () => {
  const staging = { APP_ENV: 'staging', SPIF_SITE_DOMAIN: 'investor-staging.sphinxfnd.org', PORTAL_ORIGIN: 'https://investor-staging.sphinxfnd.org', PORTAL_ADMIN_DOMAIN: 'treasury-staging.sphinxfnd.org' };
  assert.equal(configuredSpifSiteDomain(staging), 'investor-staging.sphinxfnd.org');
  assert.equal(portalEnvironment({ ...staging, PORTAL_ORIGIN: 'https://investor.sphinxfnd.org' }), null);
  assert.equal(portalEnvironment({ ...staging, SPIF_SITE_DOMAIN: 'investor.sphinxfnd.org' }), null);
  assert.equal(portalEnvironment({ ...staging, APP_ENV: 'preview' }), null);
});
