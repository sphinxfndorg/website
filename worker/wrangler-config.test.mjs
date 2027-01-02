import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8'));

test('wrangler config keeps production-only portal with no staging environment', () => {
  assert.equal(config.keep_vars, true);
  assert.equal(config.env?.staging, undefined);
  assert.equal(config.vars.APP_ENV, 'production');
  assert.equal(config.vars.SPIF_SITE_DOMAIN, 'investor.sphinxfnd.org');
  assert.equal(config.vars.PORTAL_ADMIN_DOMAIN, 'treasury.sphinxfnd.org');
  assert.equal(config.vars.PAYMENTS_ENABLED, 'false');
  assert.equal(config.vars.WEBAUTHN_RP_ID, 'treasury.sphinxfnd.org');
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.ok(config.compatibility_flags.includes('fetch_redirect_error'));
  assert.equal(config.d1_databases[0].database_name, 'sphinx-ico-portal');
  assert.ok(config.routes.some((route) => route.pattern === 'investor.sphinxfnd.org' && route.custom_domain));
  assert.ok(config.routes.some((route) => route.pattern === 'treasury.sphinxfnd.org' && route.custom_domain));
  assert.ok(config.routes.some((route) => route.pattern === 'spx.sphinxfnd.org' && route.custom_domain));
  assert.ok(config.routes.some((route) => route.pattern === 'adm.sphinxfnd.org' && route.custom_domain));
  assert.equal(config.routes.some((route) => route.pattern.includes('staging')), false);
});
