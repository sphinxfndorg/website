# Sphinx Foundation website

The public site at `https://sphinxfnd.org` is built from [`main/`](main/), a React, TypeScript, and Vite application. The repository also contains the ICO portal, Cloudflare Worker API, and the foundation, explorer, and whitepaper subdomain sites.

## Project layout

- `main/` — primary website source, page routes, Firebase blog administration, SEO files, and Firestore rules.
- `ico-portal/` — investor and administrator portal source.
- `worker/` — Cloudflare Worker routes for portal APIs and subdomain sites.
- `migrations/` — Cloudflare D1 schema migrations for the portal.
- `blocks/`, `fnd/`, `wp/` — explorer, foundation, and whitepaper site sources.
- `dist/` — assembled Cloudflare Pages assets generated during build; do not edit by hand.

## Local development

Install each app's dependencies once, then start the main site:

```sh
npm --prefix main install
npm --prefix ico-portal install
npm run dev
```

The primary site runs at `http://localhost:3000`. Start the investor portal separately with `npm run dev:portal`.

## Production build and deployment

```sh
npm run build
npx wrangler deploy
```

The build compiles `main/` to `dist/`, compiles the portal, and assembles the portal and subdomain assets into the same `dist/` directory. Wrangler serves that directory through the existing Worker in `worker/main.js`. The Worker continues to handle `/api/*`, D1-backed portal authentication and data, and host-based routing for `spx`, `blocks`, `foundation`, and `whitepaper` subdomains. Client-side website routes fall back to the primary site's `index.html`.

The Wrangler `build.command` runs `npm run build:ci` when Cloudflare Workers Builds executes `npx wrangler deploy`. The script installs both app dependencies from their Bun lockfiles before compiling and assembling the site. Leave the dashboard Build command as `None` while this Wrangler hook is enabled; setting both would build twice. If using a dashboard Build command instead, remove the Wrangler `build` block. Workers Builds settings are stored in Cloudflare, separately from `wrangler.json`.

Configure the Cloudflare D1 binding and Worker credentials in the Cloudflare dashboard or Wrangler secrets. `ADMIN_BOOTSTRAP_TOKEN` must be set as a secret, never as a checked-in Wrangler variable. The one-time bootstrap also requires `BOOTSTRAP_ADMIN_EMAIL`.

The ICO portal's D1 schema, account/session lifecycle, and investor data access are documented in the [portal guide](ico-portal/README.md#what-login-reads-and-writes-in-d1).

## Blog administration: Firebase sign-in and Firestore

The protected blog studio is at `https://sphinxfnd.org/admin/blog`. It uses a different authentication and data system from the SPX investor portal: Google sign-in through Firebase Authentication, with blog posts and delegated-admin records in Firestore. It does not use Cloudflare D1.

### Set up the blog administrator

1. In Firebase project `sphonx`, enable Google as an Authentication provider and add `sphinxfnd.org` under **Authentication → Settings → Authorized domains**. Add `www.sphinxfnd.org` only if administrators use that hostname. The app currently uses `sphonx.firebaseapp.com` as `authDomain`; keep it unless Firebase's custom-auth-domain and OAuth redirect setup is intentionally changed.
2. The web app reads its Firebase browser configuration from [`main/firebase-applet-config.json`](main/firebase-applet-config.json). These are public client identifiers, not an Admin SDK private key or service-account credential.
3. [`firebase.json`](firebase.json) selects the Firestore rules file and database ID. Apply the rules from this repository with:

```sh
npx firebase-tools deploy --only firestore:rules
```

The Firebase CLI must be authenticated to the project selected by [`.firebaserc`](.firebaserc). The deployed rules default to deny and enforce authorization in Firestore itself; hiding the admin interface in the browser is not the security boundary.

### How blog login and logout work

1. At `/admin/blog`, an administrator chooses **Sign in with Google**. Firebase Authentication runs the Google popup flow and maintains the signed-in web session. The app does not receive or store the Google password.
2. On authentication state changes, the app requires a verified Google email. The primary administrator is the verified account `foundersphinx@gmail.com`. For any other account, the app reads the Firestore document `admins/{firebaseUid}` and grants the admin interface only if that UID is listed.
3. Firestore rules repeat these checks on every protected data operation. To add a delegated admin, have them sign in once with their verified Google account, then have the primary administrator use the studio's **Administrators** tab to add their Firebase UID, label, and email. The primary administrator can also revoke their record there. A delegated admin record stores the Firebase UID, label, email, granting administrator UID, and creation timestamp. A verified sign-in alone does not grant blog access.
4. On logout, the app calls Firebase Authentication `signOut`. Firebase clears the browser's local signed-in state; there is no blog-admin session row to delete from Firestore. Logging out does not delete blog posts or the administrator allowlist record.

### What Firestore stores and returns

- `posts/{slug}` stores article slug, title, category, published label, reading time, author and author UID, summary, content, draft/published status, and creation/update timestamps. Public blog queries can read published posts. Drafts and administrator listing/editing are restricted to authorized admins. Publishing changes a post's status to `published`; the public blog then retrieves it from Firestore.
- `admins/{firebaseUid}` stores delegated-admin allowlist records. The signed-in user reads their own document to determine delegated access; only the primary administrator can list or change the allowlist.
- Firebase Authentication, rather than Firestore, manages Google identity and authentication state. The app does not write login passwords or session tokens into Firestore. Baseline articles in the source code can be used as public fallback content; they are not admin-managed Firestore documents until explicitly seeded.

Use strong authentication on the primary Google account and review delegated admins regularly. The Firestore rules, rather than the public Firebase browser config, protect draft content and CMS writes.

## Main website routes

`/`, `/protocol`, `/technology`, `/spif`, `/ecosystem`, `/network`, `/explorer`, `/spx`, `/roadmap`, `/foundation`, `/resources`, `/blog`, `/developers`, `/security`, `/community`, `/legal/privacy`, `/legal/cookies`, and `/legal/terms`.

The legacy static homepage is retired. Shared CSS and JavaScript remain in the output because the standalone foundation subdomain still uses them.
