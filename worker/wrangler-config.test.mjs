import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8'));

test('staging uses its own Worker, closed payment flag, host, assets, and isolated D1 name', () => {
  const staging = config.env.staging;
  assert.equal(config.keep_vars, true);
  assert.equal(staging.name, 'website-staging');
  assert.equal(staging.workers_dev, false);
  assert.equal(staging.preview_urls, false);
  assert.equal(staging.vars.APP_ENV, 'staging');
  assert.equal(staging.vars.PAYMENTS_ENABLED, 'false');
  assert.equal(staging.vars.SPIF_SITE_DOMAIN, 'investor-staging.sphinxfnd.org');
  assert.equal(staging.vars.PORTAL_ORIGIN, 'https://investor-staging.sphinxfnd.org');
  assert.equal(staging.vars.PORTAL_AUTH_ENABLED, 'true');
  assert.equal(staging.vars.AUTH_PEPPER_VERSION, '1');
  assert.equal(staging.vars.WEBAUTHN_RP_ID, 'treasury-staging.sphinxfnd.org');
  assert.notEqual(staging.vars.WEBAUTHN_RP_ID, 'sphinxfnd.org');
  assert.notEqual(staging.vars.WEBAUTHN_RP_ID, config.vars.WEBAUTHN_RP_ID);
  assert.equal(staging.vars.TURNSTILE_SITE_KEY, '0x4AAAAAAHE7smpoyvUkBLob');
  assert.deepEqual(staging.d1_databases.map(({ binding }) => binding), ['DB']);
  assert.equal(staging.d1_databases[0].database_name, 'sphinx-ico-portal-staging');
  assert.equal(staging.d1_databases[0].database_id, '7f8f3f0d-72c7-4152-b71b-219fbe4576d0');
  assert.notEqual(staging.d1_databases[0].database_id, config.d1_databases[0].database_id);
  assert.ok(staging.routes.some((route) => route.pattern === 'investor-staging.sphinxfnd.org' && route.custom_domain));
  assert.ok(staging.routes.some((route) => route.pattern === 'spx-staging.sphinxfnd.org' && route.custom_domain));
  assert.ok(staging.routes.some((route) => route.pattern === 'adm-staging.sphinxfnd.org' && route.custom_domain));
});

test('production domain and production D1 remain separate from staging configuration', () => {
  assert.equal(config.vars.APP_ENV, 'production');
  assert.equal(config.vars.SPIF_SITE_DOMAIN, 'investor.sphinxfnd.org');
  assert.equal(config.vars.PAYMENTS_ENABLED, 'false');
  assert.equal(config.vars.WEBAUTHN_RP_ID, 'treasury.sphinxfnd.org');
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.ok(config.compatibility_flags.includes('fetch_redirect_error'));
  assert.equal(config.d1_databases[0].database_name, 'sphinx-ico-portal');
  assert.ok(config.routes.some((route) => route.pattern === 'spx.sphinxfnd.org' && route.custom_domain));
  assert.ok(config.routes.some((route) => route.pattern === 'adm.sphinxfnd.org' && route.custom_domain));
  assert.equal(config.env.staging.d1_databases[0].database_name === config.d1_databases[0].database_name, false);
});
