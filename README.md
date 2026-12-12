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

Wrangler's `build.command` runs `npm run build:ci` before `npx wrangler deploy` uploads the Worker. The CI build installs both app dependencies from their Bun lockfiles before compiling and assembling the site. This also works with Workers Builds' **Build command** left as `None`; if you configure a dashboard Build command, use `npm run build:ci` there and remove `build.command` from `wrangler.json` to avoid running the build twice. Workers Builds settings themselves are stored in Cloudflare, separately from `wrangler.json`.

Configure the Cloudflare D1 binding and Worker credentials in the Cloudflare dashboard or Wrangler secrets. `ADMIN_BOOTSTRAP_TOKEN` must be set as a secret, never as a checked-in Wrangler variable. The one-time bootstrap also requires `BOOTSTRAP_ADMIN_EMAIL`.

The public site's editorial content and administrator authentication use Firebase. `main/firebase-applet-config.json` contains browser app identifiers; it is not an Admin SDK credential. Firestore access is enforced by `main/firestore.rules`, and [`firebase.json`](firebase.json) maps those rules to the named database used by the app. Deploy rules with:

```sh
npx firebase-tools deploy --only firestore:rules
```

The Firebase CLI must be authenticated to the project in `.firebaserc`. The primary blog administrator is selected by verified Google account email in the rules; secure that Google account with strong authentication and review delegated admins regularly.

## Main website routes

`/`, `/protocol`, `/technology`, `/spif`, `/ecosystem`, `/network`, `/explorer`, `/spx`, `/roadmap`, `/foundation`, `/resources`, `/blog`, `/developers`, `/security`, `/community`, `/legal/privacy`, `/legal/cookies`, and `/legal/terms`.

The legacy static homepage is retired. Shared CSS and JavaScript remain in the output because the standalone foundation subdomain still uses them.
