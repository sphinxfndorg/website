# SPX ICO Portal

This guide explains how investors and administrators use the portal, what the Cloudflare Worker stores in D1, and how the payment and allocation workflow operates.

## How the portal is hosted

The portal is a React application built from this directory and served by the website's existing Cloudflare Worker:

- Main address: `https://spx.sphinxfnd.org/`
- Website path: `https://sphinxfnd.org/ico-portal/`
- Worker API: same-origin `/api/...` endpoints
- Server database: Cloudflare D1 through the Worker `DB` binding

The D1 binding is declared in the root [`wrangler.json`](../wrangler.json) as `DB`, pointing to `sphinx-ico-portal`. Its schema is managed by [`../migrations/0001_portal_auth.sql`](../migrations/0001_portal_auth.sql); do not create tables by hand or point production at a different database without reviewing the migration and binding first. Apply pending migrations with `npx wrangler d1 migrations apply sphinx-ico-portal --remote` after confirming the target environment.

The Vite build writes the public application bundle to `../ico-portal-assets/`. The Worker serves that bundle at the SPX subdomain root and at `/ico-portal/`. The application keeps portal records in D1; it does not persist investor, payment, or admin records in browser storage.

The Worker also serves the existing website's static files from the repository root. The root `.assetsignore` excludes Worker source, migrations, Wrangler configuration, and local credentials from the public asset upload.

## Investor account lifecycle

### 1. An administrator invites an investor

There is no public signup and no automatic email delivery. An administrator creates an investor record in **Investor Management**, then creates a one-time invitation. The administrator copies the link and sends it to the intended investor through an approved private channel. The link contains a secret token; treat it like a password and do not post it publicly.

The invite token is random, stored in D1 only as a SHA-256 hash, expires after 24 hours, and can be used once. The raw token is shown to the administrator when the invitation is created; the portal cannot retrieve it later.

### 2. The investor registers and signs in

The investor can open the invitation link directly, or visit `https://spx.sphinxfnd.org/register` and paste the full invitation link or token. They choose and confirm a password of at least 15 characters. Registration consumes the invitation; it does not automatically sign the investor in. After seeing the success message, the investor signs in at `https://spx.sphinxfnd.org/login` with the invited email address and chosen password.

An administrator-issued password-reset link follows the same one-time, 24-hour process. It is sent manually; there is no self-service email reset. Completing a reset revokes the user's existing sessions.

### What login reads and writes in D1

Login is handled by the Cloudflare Worker, not Firebase. The browser sends the email and password to `POST /api/auth/login` over the same origin. The Worker reads the matching active account from `users`, checks its PBKDF2-HMAC-SHA-256 password hash, and checks rate-limit records. On a failed attempt it updates `login_attempts` using hashed email/IP keys; it does not store the password. On success it clears that account's rate-limit keys, removes that user's previous sessions and expired session rows, creates a cryptographically random session token, and stores only the token's SHA-256 hash in `sessions` with the user ID and expiry.

The raw session token is returned only as an eight-hour `HttpOnly`, `Secure`, `SameSite=Strict` cookie. On page load, the browser sends that cookie to `GET /api/auth/me`. The Worker hashes the presented token, joins `sessions` to `users`, and returns a minimal identity/role record only if the session has not expired and the account is active. It then loads `/api/portal`: administrators receive administrative portal data, while investors receive only their own investor record, investments, and notifications plus shared sale-stage and portal configuration data. The UI keeps that response in memory; investor and administrator records are not persisted in browser local storage.

Logout sends `POST /api/auth/logout`. The Worker hashes the cookie token, deletes the matching `sessions` row from D1, and expires the browser cookie. The portal also clears its in-memory user and data state. Logout does not delete the user's account, investment ledger, audit history, or notifications. If a session cookie is missing, the Worker still returns success and clears the cookie; expired sessions are rejected and cleaned up on a later successful login.

The D1 tables and their purposes are listed in [What is stored in D1](#what-is-stored-in-d1). Firebase is not used for this portal login; Firebase Authentication and Firestore are used separately for the public site's blog CMS.

New investor records begin with **Pending KYC**. An administrator must complete the project's identity checks and change the account to **Verified** before the investor can submit a payment. An unverified account can sign in, but payment submission is rejected by the Worker.

### Password reset and password change

There is no self-service email reset. An administrator issues a one-time reset link from Investor Management and sends it manually. The investor chooses a new password using the reset page. Reset tokens expire after 24 hours, are stored only as hashes, and are single-use. Completing a reset revokes all of that user's existing sessions.

An authenticated user can also change their password from Account Settings by supplying the current password. That change also revokes all active sessions, so the user signs in again afterward.

Passwords must contain at least 15 characters. They are hashed with PBKDF2-HMAC-SHA-256, a unique random 128-bit salt, and 600,000 iterations. Login, invite, and reset operations are rate-limited. Cloudflare Workers Free has a 10 ms CPU limit per request; use Workers Paid and measure the password KDF in the deployed environment before onboarding accounts. Local Node timings do not establish Worker CPU use. See [OWASP's Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/), and [Workers Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).

## Buying SPX: investor payment flow

### Before accepting funds

Real payment submission is deliberately disabled by default. The D1 `real_payments_enabled` setting starts as `false`; seeded sale stages are disabled and have zero prices and limits. Treasury addresses and USDT contract addresses are not automatically populated. These defaults mean the repository is not, by itself, an open or ready-to-use token sale.

Before accepting funds, administrators must independently confirm the sale terms and legal readiness, configure each supported network's official USDT receiving wallet and token contract, configure stage prices/date windows/minimums/maximums/allocation caps, and test the complete flow in staging. Only then may an administrator explicitly enable real payment submission. Keep it disabled until all addresses and contract identifiers have been checked against trusted sources.

### Investor steps

When payments are enabled, the selected sale stage is active and within its configured date window, and the investor is verified:

1. The investor opens **Buy SPX**, selects an active sale stage and network, and enters a USDT amount. The portal calculates an estimate from the configured stage price and checks the configured amount limits and remaining allocation cap.
   The current network choices are Ethereum (ERC-20), Arbitrum One, BNB Smart Chain (BEP-20), Polygon (POS), and TRON (TRC-20). A network can accept a payment only when its treasury wallet and USDT contract are configured and valid; seeing a network in the interface is not, by itself, an instruction to send funds.
2. Before sending anything, the investor checks the selected network, exact amount, official receiving address, and USDT contract shown by the portal. The investor sends USDT from their own wallet directly to the configured treasury address. The portal never requests a seed phrase or private key, never controls the investor's wallet, and never sends or holds funds.
3. After the transfer is visible on the selected network, the investor submits the network, USDT amount, sender wallet address, and transaction hash in the portal. The Worker validates the account, payment switch, active stage and dates, treasury and token-contract configuration, amount limits, allocation cap, wallet format, and transaction-hash format. It calculates the SPX allocation again using the server-side stage price; the browser's estimate is not authoritative.
4. A successful submission creates a **Pending** investment record. The investor and administrators receive portal notifications. The record contains the chain, transaction hash, submitted amount, sender and treasury addresses, price snapshot, calculated SPX amount, and submission time. A `(network, transaction hash)` uniqueness constraint prevents the same transaction from being submitted twice on one network.
5. The investor can follow the record in **My Investments** and the allocation ledger. A pending entry is not a confirmed purchase and does not count toward the confirmed SPX allocation.

### What happens after the transfer

The Worker does **not** watch blockchains or automatically detect, confirm, or reconcile a transfer. A **Pending** record means only that the investor submitted its details. An administrator must open the transaction in the appropriate block explorer and manually check that it is successful on the selected network, uses the configured USDT contract, came from the reported sender, and reached the recorded treasury address for the reported amount. Administrators should apply the project's network-finality policy before reviewing a transfer; the portal does not enforce a confirmation count automatically.

The administrator records a review note and either:

- **Verifies** the payment: the record becomes `Verified`, the server-calculated SPX amount becomes a confirmed ledger allocation, and the reviewer's identity, time, note, and audit event are recorded. The investor receives a notification. This is an accounting confirmation only; it does not send SPX.
- **Rejects** the payment: the record becomes `Rejected`, the rejection reason is visible to the investor, and the allocation is excluded from confirmed totals. Rejection does not reverse the blockchain transfer or refund USDT. Any refund or payment dispute must be handled through a separately approved treasury process; the portal has no refund function.

The Worker never trusts a receiving address sent in a payment request. Receiving addresses and token contract addresses come from server-side D1 configuration. Payment status and allocation values are changed through the admin review API, not by the investor's browser.

## Allocation records and future mainnet claims

The allocation screens show ledger records. Only `Verified` payments count toward confirmed allocations. Pending payments are shown as pending verification; rejected payments do not count. Each accepted record uses the server-calculated amount and the stage-price snapshot stored when it was submitted.

### Current mainnet and claim status

**Investors cannot currently claim or receive SPX through this portal.** The mainnet status is `Coming Soon`, distribution is `Pre-Launch Locked`, and claiming and distribution flags are off. There is no claim form, claim API, wallet connection/signing flow, token transfer, or claim/distribution database table. A verified allocation is an internal ledger entry only. It is not an on-chain token balance, proof that tokens have been minted, or a promise that this portal can distribute them.

### What must happen before claims are offered

Mainnet claiming is a future capability and must not be described as available until it has been designed, implemented, audited, and announced. Before launch, the project must publish the official network and token contract, finalize the distribution/claim method and eligibility rules, reconcile verified investments, determine how an investor proves control of the destination wallet, and test the complete process. The current sender-wallet field is user-submitted information; it does not prove wallet ownership and must not automatically be treated as a verified claim destination.

After a future claim feature is formally enabled, the intended investor journey is:

1. The project announces the official mainnet network, token contract, claim method, and verified instructions through official Sphinx channels.
2. The investor signs in to the existing portal account, reviews their final **Verified** allocation, and completes whatever destination-wallet ownership check the approved claim design requires.
3. The investor uses the published claim or distribution flow for that verified amount. The exact action—such as an audited on-chain claim transaction or an operator-managed distribution—depends on the implementation that is approved for mainnet; neither exists in this codebase today.
4. The portal records a claim/distribution result and transaction reference only after that workflow is implemented and confirmed. Investors verify receipt on the official block explorer.

Until an official claim feature and announcement exist, do not send funds to a claim address, sign an unknown transaction, share a private key/seed phrase, or rely on unofficial claim links. The portal itself never holds wallet keys.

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
