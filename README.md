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

## Blog administration: Cloudflare Access, Firebase sign-in, and D1

The blog studio is at `https://sphinxfnd.org/admin/blog`. Cloudflare Access gates every admin page and `/api/admin/*` request. The Worker validates the Access JWT, then separately validates the Firebase ID token and blog-admin role. Google sign-in uses Firebase Authentication. Blog posts, delegated editors, and append-only audit events are stored in the existing Cloudflare D1 database; the browser no longer reads or writes Firestore.

The primary editor is `foundersphinx@gmail.com` (the non-secret `BLOG_ADMIN_EMAIL` Worker variable). The primary editor can grant or revoke editors. D1 writes use bound SQL values; post HTML is stripped server-side and Markdown is rendered as escaped React text. Keep Cloudflare Access MFA enabled on the blog hostname and API audience. `FIREBASE_PROJECT_ID` identifies the Firebase project used for ID-token validation.

### Migration and local verification

Apply D1 migrations from the project root with `npx wrangler d1 migrations apply sphinx-ico-portal --remote` after review. To migrate existing content, install the one-time exporter dependency with `npm install --prefix main --no-save firebase-admin`, authenticate Google Application Default Credentials for `sphinx-fnd`, then run `node scripts/migrate-firestore-blog.mjs export`. The export includes legacy posts and editor records and is ignored by Git. Import previews by default; `node scripts/migrate-firestore-blog.mjs import --apply` writes through the Cloudflare D1 API and requires `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, and `CF_API_TOKEN`. Review the export and target database ID before applying. This task does not run the import or alter production data.

The integrity baseline includes the source articles. Regenerate it after reviewing desired source articles with `cd main && node --import tsx ../scripts/update-approved-blog-manifest.mjs`; for approved CMS posts, add the selected post fields to `content/approved-blog.json` after editorial review.

Firestore rules now allow reads only of legacy published posts and deny all writes. Test the rules in the local emulator with `npm run test:firestore-rules --prefix main`. The client initializes the registered reCAPTCHA Enterprise App Check provider. `main/.env.production` supplies its public site key; production Vite builds fail when the value is missing. App Check enforcement remains off until separately enabled in Firebase Console.

## Main website routes

`/`, `/protocol`, `/technology`, `/spif`, `/ecosystem`, `/network`, `/explorer`, `/spx`, `/roadmap`, `/foundation`, `/resources`, `/blog`, `/developers`, `/security`, `/community`, `/legal/privacy`, `/legal/cookies`, and `/legal/terms`.

The legacy static homepage is retired. Shared CSS and JavaScript remain in the output because the standalone foundation subdomain still uses them.
