# SPX ICO Portal

This guide explains how investors and administrators use the portal, what the Cloudflare Worker stores in D1, and how the payment and allocation workflow operates.

## How the portal is hosted

The portal is a React application built from this directory and served by the website's existing Cloudflare Worker:

- Main address: `https://spx.sphinxfnd.org/`
- Website path: `https://sphinxfnd.org/ico-portal/`
- Worker API: same-origin `/api/...` endpoints
- Server database: Cloudflare D1 through the Worker `DB` binding

The D1 binding is declared in the root [`wrangler.json`](../wrangler.json) as `DB`, pointing to `sphinx-ico-portal`. Its schema is managed by [`../migrations/0001_portal_auth.sql`](../migrations/0001_portal_auth.sql) and [`../migrations/0002_spif_identity.sql`](../migrations/0002_spif_identity.sql); do not create tables by hand or point production at a different database without reviewing the migrations and binding first. Apply pending migrations with `npx wrangler d1 migrations apply sphinx-ico-portal --remote` after confirming the target environment.

The Vite build writes the public application bundle to `../ico-portal-assets/`. The Worker serves that bundle at the SPX subdomain root and at `/ico-portal/`. The application keeps portal records in D1; it does not persist investor, payment, or admin records in browser storage.

The Worker also serves the existing website's static files from the repository root. The root `.assetsignore` excludes Worker source, migrations, Wrangler configuration, and local credentials from the public asset upload.

## Investor account lifecycle

### 1. An administrator invites an investor

There is no public signup and no automatic email delivery. An administrator creates an investor record in **Investor Management**, then creates a one-time invitation. The administrator copies the link and sends it to the intended investor through an approved private channel. The link contains a secret token; treat it like a password and do not post it publicly.

The invite token is random, stored in D1 only as a SHA-256 hash, expires after 24 hours, and can be used once. The raw token is shown to the administrator when the invitation is created; the portal cannot retrieve it later.

### 2. The investor registers and signs in

The investor can open the invitation link directly, or visit `https://spx.sphinxfnd.org/register` and paste the full invitation link or token. They choose and confirm a password of at least 15 characters. Registration consumes the invitation; it does not automatically sign the investor in. After seeing the success message, the investor signs in at `https://spx.sphinxfnd.org/login` with the invited email address and chosen password.

An administrator-issued password-reset link follows the same one-time, 24-hour process. It is sent manually; there is no self-service email reset. Completing a reset revokes the user's existing sessions.

### SPIF address linking and ownership proof

An investor must create a real SPHINCS+ key pair in USI before purchasing. They paste the public SPIF address shown by USI in **Account Settings** and request an ownership challenge. The Worker canonicalizes the SPIF address, enforces one address per investor and one investor per address, stores the address as `unverified`, and issues a random challenge that expires in 15 minutes. Issuing another challenge invalidates previous outstanding challenges. The signed text uses the exact canonical line order `SPHINX:SPIF-OWNERSHIP:V1`, `site`, `chain_id`, `investor_id`, `spif_address`, `challenge_id`, `nonce`, `expires_at`; USI must reject missing, repeated, reordered, unknown, or non-canonical fields. The default chain ID is Sphinx mainnet `7331`, configured server-side. The private key is never requested or sent to the portal.

The portal intentionally does not mark an address verified by format checks or by accepting a public key/signature from the browser. Verification requires `SPIF_VERIFIER_URL` and the secret `SPIF_VERIFIER_TOKEN`. `SPIF_VERIFIER` alone would be a Cloudflare Worker service-binding object; that does not directly bind to a standalone Go process, so the portal calls a fixed HTTPS URL. Run the verifier behind Cloudflare Tunnel or equivalent network controls, and require the random bearer token at the verifier too. The Worker sends `Authorization: Bearer …` to `POST /v1/verify-ownership`; missing URL/token, non-HTTPS URL, non-2xx replies, and network errors all fail closed and leave the address `unverified`. The current Worker caller does not send Cloudflare Access service-token headers.

The verifier receives the exact stored challenge, base64 signature, base64 public key, and expected address. It returns `{ "valid": true, "address": "<derived canonical SPIF address>" }` only after deriving the address from that key and cryptographically verifying the signature over the exact challenge bytes. It rejects missing or invalid authentication before parsing or processing the body, caps request/body field sizes, and avoids detailed crypto errors in unauthenticated responses. A completed invalid proof consumes that challenge. If the authenticated verifier is unavailable, the portal challenge remains retryable until expiry and the address stays unverified.

USI strictly parses the challenge, displays and confirms its site domain, chain ID, investor ID, SPIF address, nonce, and expiry, then signs the exact UTF-8 challenge bytes with the selected local key. Those bytes start with the explicit `SPHINX:SPIF-OWNERSHIP:V1` domain prefix and contain the fields in the displayed order. **No transaction timestamp or binary nonce is prepended to an ownership signature**; its nonce and expiry are text fields inside the challenge. The transaction signer retains its existing `timestamp || nonce || transaction message` format. USI exports only the signature and public key, never private key material. The Go verifier reuses the protocol SPHINCS+ implementation and returns the derived canonical address.

The Worker API endpoints are `POST /api/investor/spif/challenge` and `POST /api/investor/spif/verify`; both require the investor session and CSRF header. Proof verification is unavailable until both verifier settings are configured. Set `SPIF_VERIFIER_URL` to the HTTPS endpoint and store `SPIF_VERIFIER_TOKEN` with `npx wrangler secret put SPIF_VERIFIER_TOKEN`; never put the token in checked-in variables or frontend code. The Worker blocks payment submission and hides treasury instructions until SPIF status is verified. Claims remain disabled, and `/api/claims` returns `403` regardless of address status until a separate claim implementation is built and explicitly enabled. The current verified allocation ledger remains an internal accounting record only.

### Sale-phase links and investor-specific links

An administrator generates sale-phase links from **Sale Stage Management**. Each phase (Angel, Private, or Public) has a shareable URL that opens Buy SPX with that phase preselected. These links are useful for directing investors to the right sale information; they do not create an account, authenticate anyone, or make a disabled, paused, upcoming, or closed phase available for purchase.

For a link addressed to a particular investor, an administrator opens **Investor Management**, selects the link icon on that investor's row, chooses a phase, and copies the generated URL. It includes the investor record ID as a page-personalization hint, not as a credential. The investor must still sign in, and the Worker determines the account and data access from the authenticated session. If a different investor signs in, the page asks them to switch accounts. Server-side ownership checks remain in effect for every API request.

These phase links are different from account invitation links: an invitation is a secret, one-time registration token that expires after 24 hours, while a phase link is an ordinary shareable URL. To create a new investor account, first use **Invite Investor** and send that one-time invitation privately; then send the appropriate phase link separately if needed. Phase URLs use the configured portal origin and the `stage` query parameter, for example `https://spx.sphinxfnd.org/buy-spx?stage=private`. An investor-specific URL also includes `investorId`.

### What login reads and writes in D1

Login is handled by the Cloudflare Worker, not Firebase. The browser sends the email and password to `POST /api/auth/login` over the same origin. The Worker reads the matching active account from `users`, checks its PBKDF2-HMAC-SHA-256 password hash, and checks the source IP's rate-limit record. Failed attempts do not create an email/account lock; the source IP is throttled after 20 failures for at most 15 minutes, so attempts from another network do not lock the real admin out. The password is not stored. On success the Worker clears that source IP's rate-limit record, removes that user's previous sessions and expired session rows, creates a cryptographically random session token, and stores only the token's SHA-256 hash in `sessions` with the user ID and expiry. Admin login also requires a valid Cloudflare Access JWT; open `/admin` first and complete Access MFA before signing in.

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

Real payment submission is deliberately disabled by default. The Worker checks `PAYMENTS_ENABLED` on every payment submission and approval and opens them only when its server-side value is exactly the string `true`; the checked-in Wrangler configuration sets it to `false`. The older D1 `real_payments_enabled` field is not an authority for payment availability. Seeded sale stages are disabled and have zero prices and limits. Treasury addresses and USDT contract addresses are not automatically populated. These defaults mean the repository is not, by itself, an open or ready-to-use token sale.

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

The schema is defined in [`../migrations/0001_portal_auth.sql`](../migrations/0001_portal_auth.sql) and [`../migrations/0002_spif_identity.sql`](../migrations/0002_spif_identity.sql). The configured database is `sphinx-ico-portal`; its ID is in the root `wrangler.json`.

| Table | What it stores |
| --- | --- |
| `users` | Login email, display name, role, investor link, password hash, account state, and creation time. |
| `sessions` | Hash of each session token, user ID, creation time, and expiry. The raw cookie token is not stored. |
| `login_attempts` | Hashed rate-limit keys, failure counts, time window, and lock expiry. |
| `token_links` | Hashed invite/reset tokens, purpose, user, expiry, creator, and single-use timestamp. |
| `admin_bootstrap_guard` | One-time guard that prevents bootstrapping a second initial administrator. |
| `investors` | Investor identity, wallet preferences, optional SPIF address plus `unverified`/`verified` ownership status, account/KYC state, investor type, and notification preferences. |
| `spif_link_challenges` | Exact challenge text, investor/address binding, expiry, and one-use timestamp. The private key is never stored. The investor table stores the address and `unverified`/`verified` status. |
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

### Cloudflare Access and administrator MFA

The Worker fails closed for admin pages and APIs until Access is configured. Create three **Self-hosted** applications in **Cloudflare One → Access controls → Applications**. Use the existing `spx.sphinxfnd.org` hostname and the exact paths below. For each app, add an Allow policy restricted to the administrator's identity or admin IdP group, and require MFA. Cloudflare Access supports independent MFA (TOTP/security key) or an identity-provider MFA requirement.

| Protected path | Worker variable | Value |
| --- | --- | --- |
| `/admin*` | `ACCESS_AUD` | The app's Audience (AUD) tag |
| `/api/admin*` | `ACCESS_API_AUD` | The app's Audience (AUD) tag |
| `/api/auth/bootstrap-admin` | `ACCESS_BOOTSTRAP_AUD` | The app's Audience (AUD) tag |

Set `ACCESS_ISSUER` to the exact team issuer, such as `https://<team-name>.cloudflareaccess.com`. In **Workers & Pages → website → Settings → Variables and Secrets**, set all four values for the production Worker and any staging Worker. These are configuration values, not credentials; do not put the bootstrap token in these variables. The Worker fetches the Access signing keys from the fixed issuer's `/cdn-cgi/access/certs` endpoint and validates signature, issuer, audience, expiry, and not-before. It also requires the portal account's `admin` role. Admin APIs that return shared portal data (such as `/api/portal`) validate the Access UI token as well. If an admin reset link is ever issued, its redemption also requires the API Access app.

Keep the admin paths out of any **public path** overrides or Bypass policies. Requests to admin pages and routes on `workers.dev`, preview, or any noncanonical host are rejected even if they carry a copied Access token. Investors continue to use the public portal paths without Cloudflare accounts.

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

   Configure the four Access variables above in the Worker dashboard before provisioning the admin.

3. Apply the schema to the remote D1 database, then deploy the existing Worker:

   ```sh
   npx wrangler d1 migrations apply sphinx-ico-portal --remote
   npx wrangler deploy
   ```

   Wrangler's `custom_domain: true` entries in `../wrangler.json` attach the Worker to its existing custom domains and provision `spx.sphinxfnd.org` DNS and TLS during deployment. `PORTAL_ORIGIN` is set to `https://spx.sphinxfnd.org` for invite and reset links.

4. Open `https://spx.sphinxfnd.org/admin` and complete Access MFA. From that authenticated browser session, run this in the browser console, replacing the prompt values when asked. The endpoint has its own Access application and still checks the one-time bootstrap secret. The token is entered into a prompt rather than a URL or saved storage; close the tab when finished. After successful bootstrap, delete the bootstrap token secret:

   ```js
   const bootstrapToken = prompt('One-time ADMIN_BOOTSTRAP_TOKEN');
   const adminPassword = prompt('Unique admin password (15+ characters)');
   const response = await fetch('/api/auth/bootstrap-admin', {
     method: 'POST',
     headers: { Authorization: `Bearer ${bootstrapToken}`, 'Content-Type': 'application/json' },
     body: JSON.stringify({ password: adminPassword }),
   });
   console.log(response.status, await response.json());
   ```

   ```sh
   npx wrangler secret delete ADMIN_BOOTSTRAP_TOKEN
   ```

5. Sign in with the portal admin password, create an investor invite, and verify the invite, login, reset, and role-access flows in staging. Keep real payments disabled until staging tests and legal review are complete.

These commands are instructions only; running the remote migration or deployment changes Cloudflare resources.

## Local validation

The Worker tests use Node 22 or later and an in-memory SQLite-backed D1 test double:

```sh
node --test worker/portal.test.mjs
```

The security coverage includes wrong passwords, Access JWT signature/issuer/audience/expiry checks, preview-host rejection, resistance to account lockout from another IP, expired and reused invitation/reset tokens, password-reset session revocation, investor denial on admin endpoints, investor data scoping, duplicate transaction hashes, append-only audit behavior, and the SPX subdomain's SPA routes.

Portal type-check and build:

```sh
cd ico-portal
bun install --frozen-lockfile
bun run lint
bun run build
```

Local tests do not verify Cloudflare production bindings, deployed CPU usage, block-explorer decisions, legal readiness, or live payment behavior. Do not describe the portal as production-ready until those items have been tested in a controlled staging environment.
