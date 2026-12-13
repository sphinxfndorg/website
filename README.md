# Sphinx Foundation website

The public site at `https://sphinxfnd.org` is built from [`main/`](main/), a React, TypeScript, and Vite application. The repository also contains the ICO portal, Cloudflare Worker API, and the foundation, explorer, and whitepaper subdomain sites.

## Project layout

- `main/` — primary website source, page routes, Firebase sign-in, D1 backed blog administration, and legacy Firestore rules.
- `ico-portal/` — investor and administrator portal source.
- `worker/` — Cloudflare Worker routes for portal APIs and subdomain sites.
- `migrations/` — Cloudflare D1 schema migrations for the portal.
- `blocks/`, `fnd/`, `wp/` — explorer, foundation, and whitepaper site sources.
- `dist/` — assembled Cloudflare Pages assets generated during build; do not edit by hand.

## Local development

Use Node.js 20.19 or newer with npm. Install the three lockfile-defined dependency trees, then start the main site:

```sh
npm ci
npm ci --prefix main
npm ci --prefix ico-portal
npm run dev
```

The primary site runs at `http://localhost:3000`. Start the investor portal separately with `npm run dev:portal`.

## Production build and deployment

```sh
npm ci
npm ci --prefix main
npm ci --prefix ico-portal
npm run build
npx wrangler deploy
```

The build compiles `main/` to `dist/`, compiles the portal, and assembles the portal and subdomain assets into the same `dist/` directory. Wrangler serves that directory through the existing Worker in `worker/main.js`. The Worker handles `/api/*`, D1-backed portal authentication and data, and host-based routing for `spx`, `adm`, `blocks`, `foundation`, and `whitepaper` subdomains. On the admin hostname, the Worker serves the portal HTML and maps its `/ico-portal/assets/*` requests to the portal asset bundle so the page can load. Client-side website routes fall back to the primary site's `index.html`.

The Wrangler `build.command` runs `npm run build:ci` when Cloudflare Workers Builds executes `npx wrangler deploy`. Install the repository build tools with root `npm ci` before invoking Wrangler. The build script runs `npm ci` in both apps using their package locks, then compiles and assembles the site. This keeps the currently running Wrangler CLI intact while refreshing app dependencies. Leave the dashboard Build command as `None` while this Wrangler hook is enabled; setting both would build twice. If using a dashboard Build command instead, remove the Wrangler `build` block. Workers Builds settings are stored in Cloudflare, separately from `wrangler.json`.

Configure the Cloudflare D1 binding and Worker secrets in Cloudflare. `MFA_ENCRYPTION_KEY` protects Worker TOTP secrets; `SPIF_VERIFIER_TOKEN` is used only when the external verifier is configured. ICO sign-in uses Firebase Authentication (Spark plan Email/Password or Google), then the D1 invite/role allowlist and Worker-issued session. The first admin bootstrap also requires `BOOTSTRAP_ADMIN_EMAIL` and a one-time D1 MFA setup token.

The portal has three separate login audiences; one person can hold more than one role, but each role must be provisioned separately:

- **Investor:** `https://spx.sphinxfnd.org/login`. The investor must use an invited email, verify Firebase email, and sign in with email/password or Google.
- **Investor fund-management administrator:** `https://adm.sphinxfnd.org/login`. The first administrator must match `BOOTSTRAP_ADMIN_EMAIL`, present a one-time D1 setup token, and enroll Worker TOTP. Later logins require verified Firebase sign-in and TOTP. Staging uses `https://adm-staging.sphinxfnd.org/`.
- **Blog editor:** `https://sphinxfnd.org/admin/blog`. Editors use verified Google sign-in, an active `blog_admins` D1 row, and a separate Worker TOTP session. The configured primary editor can bootstrap only with an expiring setup token bound to the Firebase UID; after that, the primary can add or revoke delegated editors.

The ICO portal's D1 schema, account/session lifecycle, and investor data access are documented in the [portal guide](ico-portal/README.md#what-login-reads-and-writes-in-d1). The blog CMS uses a separate role allowlist and authorization flow.

## Blog administration: Firebase sign-in, Worker TOTP, and D1

The blog studio is at `https://sphinxfnd.org/admin/blog`. Google sign-in uses Firebase Authentication. For every admin API request, the Worker verifies the Firebase ID token and Google provider, checks account status and recent authentication, checks the active D1 admin role, and requires a TOTP-authenticated session plus CSRF token. Blog posts, delegated editors, and append-only audit events are stored in the existing Cloudflare D1 database; the browser no longer reads or writes Firestore.

The primary editor is `foundersphinx@gmail.com` (the non-secret `BLOG_ADMIN_EMAIL` Worker variable). On first setup, sign in at `/admin/blog` with that verified Google account, copy the Firebase UID shown on the restricted page, and have an operator issue a one-time setup token bound to that UID with `node scripts/create-admin-mfa-setup-token.mjs blog <FIREBASE_UID> production`. The operator runs the D1 insert command printed by the script and delivers the raw token separately. After checking the verified Google identity, active Firebase status, configured primary email, recent authentication, and unused UID-bound token, the Worker creates the `blog_admins` row and starts TOTP enrollment. Delegated editors are added by the primary editor after they sign in and provide their Firebase UID. The primary editor can revoke them as well. All blog editors require a D1 allowlist row and a Worker TOTP session. D1 writes use bound SQL values; post HTML is sanitized server-side with the shared allowlist sanitizer. `FIREBASE_PROJECT_ID` identifies the Firebase project used for ID-token validation. ICO admin APIs require verified Firebase sign-in, a D1 admin role, and Worker-verified TOTP.

### Migration and local verification

Apply D1 migrations from the project root with `npx wrangler d1 migrations apply sphinx-ico-portal --remote` after reviewing the target database. To migrate existing content, install the one-time exporter dependency with `npm install --prefix main --no-save firebase-admin`, authenticate Google Application Default Credentials for `sphinx-fnd`, then run `node scripts/migrate-firestore-blog.mjs export`. The export includes legacy posts and editor records and is ignored by Git. Import previews by default; `node scripts/migrate-firestore-blog.mjs import --apply` writes through the Cloudflare D1 API and requires `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, and `CF_API_TOKEN`. Review the export and target database ID before applying.

The integrity baseline includes the source articles. Regenerate it after reviewing desired source articles with `cd main && node --import tsx ../scripts/update-approved-blog-manifest.mjs`; for approved CMS posts, add the selected post fields to `content/approved-blog.json` after editorial review.

Firestore rules now allow reads only of legacy published posts and deny all writes. Test the rules in the local emulator with `npm run test:firestore-rules --prefix main`. The client initializes the registered reCAPTCHA Enterprise App Check provider. `main/.env.production` supplies its public site key; production Vite builds fail when the value is missing. App Check enforcement remains off until separately enabled in Firebase Console.

## Main website routes

`/`, `/protocol`, `/technology`, `/spif`, `/ecosystem`, `/network`, `/explorer`, `/spx`, `/roadmap`, `/foundation`, `/resources`, `/blog`, `/developers`, `/security`, `/community`, `/legal/privacy`, `/legal/cookies`, and `/legal/terms`.

The legacy static homepage is retired. Shared CSS and JavaScript remain in the output because the standalone foundation subdomain still uses them.
