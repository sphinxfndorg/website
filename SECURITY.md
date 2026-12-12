# Website and portal security operations

## Implemented in this repository

- The Cloudflare Worker attaches a Content Security Policy and common browser security headers to API, static, and redirect responses. Inline scripts on the legacy foundation and whitepaper pages are allowed by SHA-256 hash only. No inline event handlers or `unsafe-inline` script policy is enabled.
- The foundation page no longer loads Google Analytics without consent. The main React site loads Google Analytics only after analytics consent.
- Firebase App Check uses the registered reCAPTCHA Enterprise provider. The production build requires `VITE_FIREBASE_APPCHECK_SITE_KEY`; this is a public site key. The Worker CSP allows the exact Firebase App Check and Enterprise reCAPTCHA endpoints without host wildcards.
- Firestore rules allow reads only for legacy published posts and deny all writes. The blog now uses Worker/D1 endpoints.
- Blog administration writes pass through `/api/admin/blog`, with Cloudflare Access JWT validation, Firebase ID-token verification, a D1 role check, server validation/sanitization, and audit events.
- Worker D1 values are bound parameters. SQL column/table/order fragments are static; role-specific query selection chooses from fixed SQL statements. Server exceptions return a generic API error.
- Markdown content is rendered as React text nodes. The legacy foundation modal copies an existing static photo node with `cloneNode`; it does not insert content using `innerHTML`.
- Existing Cloudflare Access checks protect portal administrator pages and APIs, and application role checks still run in the Worker. Investor data queries are scoped to the authenticated investor ID.
- `node --test worker/portal.test.mjs` covers wrong passwords, SQL injection in login/search/sort/IDs/payment fields, user scoping and role checks, Access token checks, token expiry/reuse, duplicate transactions, and security response headers.
- `npm run integrity:check` builds no production resources. It compares live sitemap/robots, approved sitemap pages, built files, and published D1 blog posts against `content/approved-blog.json`. Any changed/unknown post, hash difference, unexpected redirect, failed status, or page URL outside the configured origin exits nonzero.

## Required manual configuration before production use

1. **App Check enforcement remains off.** The app registration is confirmed as reCAPTCHA Enterprise and the production key matches the registered site key. Monitor App Check metrics after a release, then enable enforcement only as a separate reviewed Firebase Console change.
2. **Restrict the Firebase browser API key.** In Google Cloud Console, apply website HTTP referrer restrictions to the actual production and approved preview origins, and API restrictions for the Firebase APIs this app uses. This key is intentionally public Firebase client configuration, not a service-account credential.
3. **Configure any Sphinx RPC/Explorer origins in both places.** If build-time `VITE_SPHINX_RPC_URL` or `VITE_SPHINX_EXPLORER_API_URL` is set, add the corresponding HTTPS origin to the Worker `CSP_CONNECT_ORIGINS` variable. Values are validated as HTTPS origins before inclusion in `connect-src`. This avoids weakening the policy to arbitrary outbound connections.
4. **Verify Cloudflare Access policy and domain coverage.** Require MFA for `/admin*` and `/api/admin/*` on the production host. Keep Access policies on the custom domain and ensure preview and `workers.dev` hosts are not exposed; the Worker also denies admin routes on those hosts.
5. **Enable GitHub Actions notifications** for failures of “Site integrity”. The workflow has no deploy permission and only reads `main` and fetches the public production site. It must be installed/enabled on the repository's protected `main` branch.
6. **Firestore rules tests.** `npm run test:firestore-rules --prefix main` installs the test helper and runs the local emulator cases. In this environment, installing the helper timed out at npm registry access, so the emulator cases remain unverified here.

## Audit limits and production blockers

- This workspace cannot read the production D1 database, Cloudflare deployment settings, Firebase Console enforcement state, or GitHub repository notification settings. No production resources were changed.
- Existing Firestore blog documents remain in the Firebase database until the operator reviews and runs `scripts/migrate-firestore-blog.mjs`. The application uses D1; legacy published Firestore documents remain readable by the public under the retained rules until data cleanup is separately approved.
- The web inspection tool could read the homepage but could not retrieve the live sitemap, robots file, or SPX subdomain. Run `npm run integrity:check` from a trusted environment with network access to establish live baseline results.
- Remaining Firebase runtime use: Firebase App initialization, Google Authentication for blog administrators, and App Check initialization. The app no longer imports Firestore. Firebase Storage, Realtime Database, Hosting, and Functions are not used. No Firebase service-account key or private-key credential was found. The browser API key is public and still needs referrer/API restrictions.
- The D1 regression tests use a local in-memory SQLite database initialized from checked-in migrations. They do not access production D1.
- Dependency lockfiles are Bun lockfiles; Bun is not installed in this workspace, and npm audit could not complete against them. Dependency vulnerability status therefore remains unverified. Current lock resolution includes Vite 8.4.2; the reviewed Vite advisories affect earlier versions, but this does not substitute for a complete lockfile-aware audit.
- The integrity workflow treats the repository's default-branch build as approved. Protect that branch with required review and restrict deploy credentials; a compromised approved source branch could otherwise produce a matching malicious build.
- The integrity job compares blog content with the source-approved manifest. Content imported from old Firestore data or edited in the CMS must be reviewed and added to that manifest before it can pass this check. The job cannot enumerate unlinked Worker routes or account-level DNS changes; those require Cloudflare inventory/log access.
