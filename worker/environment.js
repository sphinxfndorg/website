const ENVIRONMENTS = Object.freeze({
  production: Object.freeze({ siteDomain: 'investor.sphinxfnd.org', portalOrigin: 'https://investor.sphinxfnd.org', adminDomain: 'treasury.sphinxfnd.org' }),
  staging: Object.freeze({ siteDomain: 'investor-staging.sphinxfnd.org', portalOrigin: 'https://investor-staging.sphinxfnd.org', adminDomain: 'treasury-staging.sphinxfnd.org' }),
});

export function portalEnvironment(env) {
  const expected = ENVIRONMENTS[env.APP_ENV];
  if (!expected || env.SPIF_SITE_DOMAIN !== expected.siteDomain || env.PORTAL_ORIGIN !== expected.portalOrigin || env.PORTAL_ADMIN_DOMAIN !== expected.adminDomain) return null;
  return { ...expected, name: env.APP_ENV };
}

export function configuredSpifSiteDomain(env) {
  return portalEnvironment(env)?.siteDomain || null;
}
