# SPX ICO Portal

This guide explains how investors and administrators use the portal, what the Cloudflare Worker stores in D1, and how the payment and allocation workflow operates.

## How the portal is hosted

The portal is a React application built from this directory and served by the website's existing Cloudflare Worker:

- Main address: `https://spx.sphinxfnd.org/`
- Website path: `https://sphinxfnd.org/ico-portal/`
- Worker API: same-origin `/api/...` endpoints
- Server database: Cloudflare D1 through the Worker `DB` binding

The Vite build writes the public application bundle to `../ico-portal-assets/`. The Worker serves that bundle at the SPX subdomain root and at `/ico-portal/`. The application keeps portal records in D1; it does not persist investor, payment, or admin records in browser storage.

The Worker also serves the existing website's static files from the repository root. The root `.assetsignore` excludes Worker source, migrations, Wrangler configuration, and local credentials from the public asset upload.

## Investor account lifecycle

### Registration is by invitation

There is no public account signup and no email delivery service. An administrator creates the investor account and copies the one-time invitation link to send through an approved private channel.

Investors can use the link directly or open `https://spx.sphinxfnd.org/register` and paste the invitation URL or token. The registration form asks the investor to choose and confirm a password. A valid invite is random, stored in D1 as a SHA-256 hash, expires after 24 hours, and can be used once. The raw token is only returned to the administrator when the link is created.

New investors start with `Pending KYC`. An administrator must mark an investor `Verified` before that account can submit a payment.

### Login and logout

Investors and administrators sign in at `https://spx.sphinxfnd.org/login` using their email and password. The Worker verifies the password and issues a server-side session. The browser receives an eight-hour `HttpOnly`, `Secure`, `SameSite=Strict` cookie; the cookie token itself is stored in D1 only as a hash. Logout deletes the session and clears the cookie.

The Worker checks authentication and role on API endpoints. Investor data queries are scoped to that investor's own D1 ID. Admin routes reject investor sessions. Mutating requests also require the same origin and the portal CSRF header.

### Password reset and password change

There is no self-service email reset. An administrator issues a one-time reset link from Investor Management and sends it manually. The investor chooses a new password using the reset page. Reset tokens expire after 24 hours, are stored only as hashes, and are single-use. Completing a reset revokes all of that user's existing sessions.

An authenticated user can also change their password from Account Settings by supplying the current password. That change also revokes all active sessions, so the user signs in again afterward.

Passwords must contain at least 15 characters. They are hashed with PBKDF2-HMAC-SHA-256, a unique random 128-bit salt, and 600,000 iterations. Login, invite, and reset operations are rate-limited. Cloudflare Workers Free has a 10 ms CPU limit per request; use Workers Paid and measure the password KDF in the deployed environment before onboarding accounts. Local Node timings do not establish Worker CPU use. See [OWASP's Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/), and [Workers Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).

## How to submit a payment

Payment submission is deliberately gated off by default. The D1 `real_payments_enabled` setting starts as `false`. Keep it off until the portal has passed staging checks and legal review.

When payment submission is enabled and the investor is verified:

1. The investor opens Buy SPX, chooses an active sale stage and supported chain, and sees the receiving address configured by an administrator.
2. The investor sends USDT directly to that receiving address using their own wallet. The portal does not custody keys or move funds.
3. The investor submits the chain, asset, USDT amount, sender wallet, and transaction hash.
4. The Worker validates the submission, checks the stage dates and limits, and calculates the SPX amount from the server's stage price. It records the payment as `Pending` and stores a price snapshot and treasury address with the record.
5. An administrator opens the transaction in the chain's block explorer and verifies the transfer manually. The administrator approves or rejects the record with a required review note.

The Worker never trusts a receiving address sent in a payment request. Receiving addresses and token contract addresses are saved in server-side D1 configuration and returned to the portal for display. D1 enforces a unique `(chain, transaction hash)` pair; duplicate submissions are rejected, including hashes with different letter casing.

Approval marks the payment `Verified`, makes its server-calculated allocation count as a confirmed ledger allocation, records the reviewing administrator, time, and note, and sends a portal notification. Rejection stores the reason, leaves the allocation unconfirmed, and notifies the investor. Neither action verifies the chain automatically, refunds or transfers funds, or distributes tokens.

## Token allocation and claiming

The allocation screens report ledger amounts only. Pending and rejected submissions do not count toward confirmed allocations. The Worker calculates allocation amounts using the sale stage's server-side price and stores the calculation with the investment record.

**Token claiming and distribution are disabled.** There is no claim form, claim API, token transfer, wallet signing flow, or claim/distribution database table. An approved payment creates a ledger allocation only; investors cannot claim SPX through this portal. The portal does not hold private keys and will not move or distribute tokens.

## What is stored in D1

The schema is defined in [`../migrations/0001_portal_auth.sql`](../migrations/0001_portal_auth.sql). The configured database is `sphinx-ico-portal`; its ID is in the root `wrangler.json`.

| Table | What it stores |
| --- | --- |
| `users` | Login email, display name, role, investor link, password hash, account state, and creation time. |
| `sessions` | Hash of each session token, user ID, creation time, and expiry. The raw cookie token is not stored. |
| `login_attempts` | Hashed rate-limit keys, failure counts, time window, and lock expiry. |
| `token_links` | Hashed invite/reset tokens, purpose, user, expiry, creator, and single-use timestamp. |
| `admin_bootstrap_guard` | One-time guard that prevents bootstrapping a second initial administrator. |
| `investors` | Investor identity, wallet preferences, account/KYC state, investor type, and notification preferences. |
| `sale_stages` | Stage name, price, status, date window, minimum/maximum payment, allocation cap, and description. Seeded stages begin disabled with zero values. |
| `investments` | Investor, stage, chain, asset, case-insensitive transaction hash, amount, price snapshot, calculated allocation, treasury/sender addresses, review state, reviewer, timestamps, and notes. A unique constraint prevents duplicate chain/hash submissions. |
| `portal_config` | Server-side payment flag, treasury receiving-address configuration, and disabled claims/distribution flags. Real payments start off. |
| `audit_events` | Append-only record of portal actions, actor, target, time, and details. Database triggers reject updates and deletes. |
| `support_tickets` | Investor support messages, topic, status, and creation time. |
| `notifications` | Investor/admin portal notifications and read timestamps. |

Passwords, sessions, and one-time links are not stored as plaintext credentials. Payment records contain investor-submitted transaction references and personal account details, so restrict D1 access to authorized operators and protect backups and exports.

## What administrators can do

Administrators can:

- Create investor records and one-time invites, issue reset links, edit investor details, and suspend or reinstate investor access.
- Configure sale stages, dates, prices, investment limits, and allocation caps.
- Configure receiving and token-contract addresses for supported networks.
- Keep real payment submissions off, or explicitly enable the server-side gate after the required testing and review.
- Review pending payments manually, add approval/rejection notes, and inspect the audit log.
- Read support tickets and update their status.

Admin actions are checked in the Worker and recorded in the append-only audit log. Investors can update only their own profile, submit their own support request, and read their own portal data and notifications.

## First administrator and deployment

The first administrator is provisioned with a one-time Worker endpoint; no default credentials are included. D1 already has a configured ID in `../wrangler.json`. Confirm it is the intended database before running remote commands.

1. Install dependencies and build the portal:

   ```sh
   cd ico-portal
   bun install --frozen-lockfile
   bun run lint
   bun run build
   cd ..
   ```

2. Configure the bootstrap email and a high-entropy bootstrap token as Worker secrets. Do not put secrets in the repository or frontend bundle:

   ```sh
   npx wrangler secret put BOOTSTRAP_ADMIN_EMAIL
   npx wrangler secret put ADMIN_BOOTSTRAP_TOKEN
   ```

3. Apply the schema to the remote D1 database, then deploy the existing Worker:

   ```sh
   npx wrangler d1 migrations apply sphinx-ico-portal --remote
   npx wrangler deploy
   ```

   Wrangler's `custom_domain: true` entries in `../wrangler.json` attach the Worker to its existing custom domains and provision `spx.sphinxfnd.org` DNS and TLS during deployment. `PORTAL_ORIGIN` is set to `https://spx.sphinxfnd.org` for invite and reset links.

4. Bootstrap the first admin once, replacing the origin and password values. Use a unique password of at least 15 characters:

   ```sh
   curl -X POST https://spx.sphinxfnd.org/api/auth/bootstrap-admin \
     -H "Authorization: Bearer $ADMIN_BOOTSTRAP_TOKEN" \
     -H "Content-Type: application/json" \
     -H "X-Portal-Request: 1" \
     --data '{"password":"YOUR_UNIQUE_PASSWORD_OF_15_OR_MORE_CHARACTERS"}'
   ```

   After successful bootstrap, delete the bootstrap token secret:

   ```sh
   npx wrangler secret delete ADMIN_BOOTSTRAP_TOKEN
   ```

5. Sign in at `https://spx.sphinxfnd.org/login`, create an investor invite, and verify the complete invite, login, reset, and role-access flows in staging. Keep real payments disabled until staging tests and legal review are complete.

These commands are instructions only; running the remote migration or deployment changes Cloudflare resources.

## Local validation

The Worker tests use Node 22 or later and an in-memory SQLite-backed D1 test double:

```sh
node --test worker/portal.test.mjs
```

The security coverage includes wrong passwords, expired and reused invitation/reset tokens, password-reset session revocation, investor denial on admin endpoints, investor data scoping, duplicate transaction hashes, append-only audit behavior, and the SPX subdomain's SPA routes.

Portal type-check and build:

```sh
cd ico-portal
bun install --frozen-lockfile
bun run lint
bun run build
```

Local tests do not verify Cloudflare production bindings, deployed CPU usage, block-explorer decisions, legal readiness, or live payment behavior. Do not describe the portal as production-ready until those items have been tested in a controlled staging environment.
