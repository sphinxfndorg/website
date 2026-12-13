# Sphinx Foundation website

The public site at `https://sphinxfnd.org` is built from [`main/`](main/), a React, TypeScript, and Vite application. The repository also contains the ICO portal, Cloudflare Worker API, and the foundation, explorer, and whitepaper subdomain sites.

## Project layout

- `main/` — primary website source, page routes, Firebase sign-in, D1 backed blog administration, and legacy Firestore rules.
- `ico-portal/` — investor and administrator portal source.
- `worker/` — Cloudflare Worker routes for portal APIs and subdomain sites.
- `migrations/` — Cloudflare D1 schema migrations for the portal.
- `blocks/`, `fnd/`, `wp/` — explorer, foundation, and whitepaper site sources.
- `dist/` — assembled static assets served by the Cloudflare Worker; generated during build and not edited by hand.

## Technical stack and architecture

The site is built as two browser applications plus a JavaScript edge Worker. The Worker serves the built files, routes API requests, verifies identity and roles, and reads or writes application data in Cloudflare D1. Firebase is used for sign-in and the main site's App Check; it is not the application database.

| Layer | Technologies | What it does |
| --- | --- | --- |
| Main public website (`main/`) | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7 | Public Sphinx Foundation pages, public blog, and the blog editor UI. Vite compiles the app into static files. |
| ICO portal (`ico-portal/`) | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Zustand, Decimal.js, Recharts | Investor and fund administrator dashboards. Zustand holds current client UI/session state in memory; D1 remains the authoritative source for portal records and permissions. |
| Shared UI | Lucide icons, Motion | Icons and interface animation in the browser applications. |
| Identity and abuse protection | Firebase Authentication JavaScript SDK, Firebase App Check with reCAPTCHA Enterprise | Firebase provides Google and email/password identity. The Worker independently verifies Firebase ID tokens and account status. App Check is initialized for the main site; enforcement is a separate Firebase setting and remains off until enabled there. |
| Edge application/API | Cloudflare Workers, Wrangler, JavaScript modules, Web Crypto | `worker/main.js` handles `/api/*`, host-based routing, Firebase token checks, cookie sessions, CSRF, rate limits, security headers, and static asset responses. |
| Application storage | Cloudflare D1 (SQLite) and numbered SQL migrations | Stores portal users, sessions, investors, SPIF challenges, sale and payment records, blog posts, editor allowlists, and audit records. SQL values are bound parameters; D1 is not accessed directly by browser code. |
| Blog content security | `parse5` HTML parser and shared allowlist sanitizer | The Worker sanitizes submitted blog HTML before storing or returning it. Public blog reads come from D1; Firestore is not the active CMS database. |
| Ownership proof | USI desktop app and a separate Go verifier in the protocol repository | USI signs the server-issued SPIF ownership challenge locally. The website Worker sends the proof to the configured HTTPS verifier with a bearer secret. The verifier checks the SPHINCS+ signature and derived address. The website never receives the investor's private key. |
| Static sub-sites | Existing `blocks/`, `fnd/`, and `wp/` assets | The build copies these site bundles into the same Worker asset directory. The Worker maps their hostnames to the corresponding asset paths. |
| Build and checks | Node.js 20.19+, npm, lockfiles, Vite, Node test runner, Firebase Emulator Suite | npm installs the locked dependency trees; Vite builds each app; assembly creates `dist/`; Node runs Worker/shared/importer tests; the Firebase emulator runs Firestore rules tests. |

### Request and data flow

```mermaid
flowchart LR
  B[Browser] -->|static page and assets| W[Cloudflare Worker]
  B -->|Firebase sign-in| F[Firebase Authentication]
  B -->|HTTPS /api request with ID token or session cookie| W
  W -->|verify token and account status| F
  W -->|prepared SQL| D[(Cloudflare D1)]
  W -->|ownership challenge| B
  B -->|copy challenge| U[USI desktop app]
  U -->|signature and public key| B
  B -->|ownership proof| W
  W -->|proof + bearer auth| G[Go SPIF verifier]
  G -->|verified address result| W
```

1. **Page delivery:** Vite builds the public site and ICO portal separately. `scripts/assemble-site.mjs` copies the portal and legacy sub-site bundles into `dist/`. The Worker asset binding serves those files and routes `sphinxfnd.org`, `spx.sphinxfnd.org`, `adm.sphinxfnd.org`, `blocks.sphinxfnd.org`, `foundation.sphinxfnd.org`, and `whitepaper.sphinxfnd.org`. The `adm` host must route both the portal HTML and its `/ico-portal/assets/*` files or the browser displays a blank page.
2. **Sign-in:** Firebase creates the browser identity. The browser sends its Firebase ID token to the Worker. The Worker checks its cryptographic signature and claims, checks Firebase account status, then applies the correct D1 invitation or role rules. It issues a short-lived server session in secure cookies. Admin actions additionally require the appropriate Worker-verified TOTP session and CSRF checks.
3. **Data access:** browser code calls the Worker API. The Worker scopes investor queries to the authenticated investor, enforces admin/editor roles on every protected endpoint, validates input, and uses parameterized D1 statements. D1, rather than browser state, is authoritative for account roles, investments, blog posts, and audit history.
4. **Blog editing:** a Google-authenticated editor submits blog changes to `/api/admin/blog`. The Worker checks Firebase identity, the D1 UID allowlist, active TOTP session, and CSRF/origin, sanitizes HTML, then writes D1. Public article requests read published D1 rows. Firestore retains only legacy published-post reads under restrictive rules; writes are denied.
5. **SPIF ownership:** the Worker issues a single-use, expiring challenge bound to the configured site domain, chain, investor, and address. USI displays and signs the exact challenge locally. The Worker calls the external Go verifier over HTTPS using `SPIF_VERIFIER_TOKEN`; verifier downtime fails closed and leaves the address unverified. Production and staging use separate allowed domains and verifier settings.
6. **Payment and claims:** payment submissions and approvals are rejected unless the Worker configuration is exactly `PAYMENTS_ENABLED="true"`; the checked-in value is `false`. When enabled in a separately reviewed future release, submissions are manually checked by an admin. The portal does not move funds or distribute tokens, and claim endpoints remain disabled.

### Dependency and build boundaries

This repository has three npm lockfiles: one at the root for Wrangler, build assembly, and shared tools; one in `main/`; and one in `ico-portal/`. Bun is not part of the build. `npm run build:ci` runs `npm ci` for both apps and then the root build, so Cloudflare Workers Builds can use the same reproducible npm install path. The Worker itself is deployed with Wrangler from `wrangler.json`; that file defines production and an isolated staging Worker/D1 environment. Secrets such as `MFA_ENCRYPTION_KEY` and `SPIF_VERIFIER_TOKEN` are configured outside source control as Worker secrets.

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

### Blog editor provisioning and publishing flow

```mermaid
sequenceDiagram
  autonumber
  actor Operator
  actor Editor as Primary blog editor
  actor Delegated as Delegated editor
  participant Firebase as Firebase Auth
  participant CMS as Blog Studio
  participant Worker as Cloudflare Worker
  participant D1 as Cloudflare D1

  Editor->>Firebase: Sign in with Google and verified email
  Firebase-->>Editor: Firebase ID token and UID
  Editor->>CMS: Open /admin/blog before allowlist enrollment
  CMS-->>Editor: Show UID and request one-time provisioning
  Operator->>Operator: Run setup-token script bound to exact Firebase UID
  Operator->>D1: Execute generated insert (only token hash and expiry stored)
  Operator-->>Editor: Deliver raw single-use token out of band
  Editor->>CMS: Submit ID token and setup token
  CMS->>Worker: POST /api/admin/blog/bootstrap-primary
  Worker->>Firebase: Verify token signature, issuer, audience, expiry, Google provider, email and account status
  Worker->>D1: Match configured primary email, UID-bound token and unused state
  Worker->>D1: Consume token; create primary blog_admins allowlist row
  Worker-->>CMS: Start TOTP enrollment; no CMS admin session yet
  Editor->>CMS: Confirm enrollment with first TOTP code
  CMS->>Worker: Complete TOTP enrollment
  Worker->>D1: Encrypt TOTP secret; store recovery-code hashes
  Worker-->>Editor: Show recovery codes once

  Note over Delegated,D1: Delegated editors are provisioned by the primary editor after the editor's Google sign-in.
  Editor->>CMS: Add or revoke editor by Firebase UID/email
  CMS->>Worker: Admin mutation with active TOTP session + CSRF
  Worker->>D1: Check primary role and write allowlist/audit event

  Delegated->>Firebase: Sign in with Google
  Firebase-->>Delegated: Verified Firebase ID token
  Delegated->>CMS: Authenticate and submit TOTP code
  CMS->>Worker: Exchange identity and complete MFA
  Worker->>D1: Require active blog_admins row; validate fresh, unused TOTP
  Worker-->>CMS: Short-lived HttpOnly session + CSRF token
  CMS->>Worker: Create/update/publish post with cookie + CSRF
  Worker->>D1: Recheck editor role; sanitize HTML; write post and audit event
  D1-->>CMS: Saved post status
  CMS->>Worker: Public article request
  Worker->>D1: Read published post
  Worker-->>CMS: Sanitized published content
```

ICO fund-management administrators use a separate `users.role=admin` record, admin host and MFA enrollment. A person who needs both roles must be provisioned in both role systems and complete each system's MFA setup separately.

### Migration and local verification

Apply D1 migrations from the project root with `npx wrangler d1 migrations apply sphinx-ico-portal --remote` after reviewing the target database. To migrate existing content, install the one-time exporter dependency with `npm install --prefix main --no-save firebase-admin`, authenticate Google Application Default Credentials for `sphinx-fnd`, then run `node scripts/migrate-firestore-blog.mjs export`. The export includes legacy posts and editor records and is ignored by Git. Import previews by default; `node scripts/migrate-firestore-blog.mjs import --apply` writes through the Cloudflare D1 API and requires `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, and `CF_API_TOKEN`. Review the export and target database ID before applying.

The integrity baseline includes the source articles. Regenerate it after reviewing desired source articles with `cd main && node --import tsx ../scripts/update-approved-blog-manifest.mjs`; for approved CMS posts, add the selected post fields to `content/approved-blog.json` after editorial review.

Firestore rules now allow reads only of legacy published posts and deny all writes. Test the rules in the local emulator with `npm run test:firestore-rules --prefix main`. The client initializes the registered reCAPTCHA Enterprise App Check provider. `main/.env.production` supplies its public site key; production Vite builds fail when the value is missing. App Check enforcement remains off until separately enabled in Firebase Console.

## Main website routes

`/`, `/protocol`, `/technology`, `/spif`, `/ecosystem`, `/network`, `/explorer`, `/spx`, `/roadmap`, `/foundation`, `/resources`, `/blog`, `/developers`, `/security`, `/community`, `/legal/privacy`, `/legal/cookies`, and `/legal/terms`.

The legacy static homepage is retired. Shared CSS and JavaScript remain in the output because the standalone foundation subdomain still uses them.
