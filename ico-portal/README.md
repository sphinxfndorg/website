# SPX ICO Portal

This guide explains how investors and administrators use the portal, what the Cloudflare Worker stores in D1, and how the payment and allocation workflow operates.

## How the portal is hosted

The portal is a React application built from this directory and served by the website's existing Cloudflare Worker:

- Main address: `https://spx.sphinxfnd.org/`
- Investor login: `https://spx.sphinxfnd.org/login`
- ICO fund-management admin login: `https://adm.sphinxfnd.org/login`
- Website path: `https://sphinxfnd.org/ico-portal/`
- Worker API: same-origin `/api/...` endpoints
- Server database: Cloudflare D1 through the Worker `DB` binding

The D1 binding is declared in the root [`wrangler.json`](../wrangler.json) as `DB`, pointing to `sphinx-ico-portal`. Its schema is managed by migrations [`0001_portal_auth.sql`](../migrations/0001_portal_auth.sql) through [`0005_firebase_portal_auth.sql`](../migrations/0005_firebase_portal_auth.sql); do not create tables by hand or point production at a different database without reviewing the migrations and binding first. Apply pending migrations with `npx wrangler d1 migrations apply sphinx-ico-portal --remote` after confirming the target environment.

The Vite build writes the public application bundle to `../ico-portal-assets/`. The Worker serves that bundle at the SPX subdomain root, the dedicated `adm.sphinxfnd.org` host, and at `/ico-portal/`. On the admin host it also maps `/ico-portal/assets/*` requests to the built asset files; the HTML shell alone is not sufficient to load the application. The application keeps portal records in D1; it does not persist investor, payment, or admin records in browser storage.

The `adm` host is reserved for the ICO fund-management administrator and redirects to `/login?admin=1`; it hides investor registration and rejects investor-role sessions. The blog CMS has a separate login at `https://sphinxfnd.org/admin/blog` and separate D1 authorization. A person may hold both roles, but must be provisioned and enroll TOTP separately for each system.

The Worker also serves the existing website's static files from the repository root. The root `.assetsignore` excludes Worker source, migrations, Wrangler configuration, and local credentials from the public asset upload.

## Investor account lifecycle

### Investor identity and session flow

This sequence shows the boundary between Firebase identity, the D1 invite, and the portal's own session. Firebase account creation alone never grants portal access.

```mermaid
flowchart TD
  A[Administrator invites normalized email] --> B[Worker validates admin session, TOTP and CSRF]
  B --> C[(D1 invited user and investor row)]
  C --> D[Worker returns registration URL with email hint only]
  D --> E[Admin shares URL manually]
  E --> F[Investor registers with Firebase email/password or Google]
  F --> G[Investor verifies email]
  G --> H[Browser sends Firebase ID token to POST /api/auth/session]
  H --> I[Worker validates JWT signature, issuer, audience, expiry and provider]
  I --> J[Worker checks Firebase account is not disabled or revoked]
  J --> K{Verified email and authorized D1 record?}
  K -->|No| L[Reject and issue no session]
  K -->|Yes, investor| M{UID unbound or matches stored UID?}
  M -->|No| L
  M -->|First login| N[Atomically bind Firebase UID to invited row]
  M -->|Already bound| O[Keep existing UID binding]
  N --> P[Create random 30-minute session; store SHA-256 hash in D1]
  O --> P
  P --> Q[Set HttpOnly Secure SameSite=Strict cookie and return CSRF token]
  Q --> R[Browser calls investor APIs with cookie]
  R --> S[Worker scopes D1 queries to authenticated investor ID]
  K -->|Yes, fund-management admin| T[Return MFA challenge; no admin session yet]
  T --> U[Admin must complete TOTP before Worker creates admin session]
```

Sign-in accepts Firebase email/password or Google accounts under the Firebase Spark plan. The Worker, rather than browser state, enforces the D1 invite, UID binding, role and record ownership. Admin sign-in continues through the additional MFA sequence below.

### 1. An administrator adds an invited email

A portal administrator uses **Investor Management → Invite Investor**. The Worker creates the investor and an `invited` D1 `users` row. It returns a registration URL containing the email address, not a secret or bearer token. The administrator shares it manually. There is no public way to gain portal access: a Firebase account must use the exact verified email present in D1.

### 2. The investor registers and signs in

At `https://spx.sphinxfnd.org/register`, the investor creates a Firebase email/password account and confirms the verification email Firebase sends. They can also use Google sign-in from the login page. For Google, Firebase must report `email_verified=true`. Spark plan email/password and Google sign-in are used; do not enable Identity Platform or paid authentication features.

The browser sends the Firebase ID token to `POST /api/auth/session`. The Worker validates its RS256 signature, key ID, issuer, audience, expiry, issued-at time, verified-email claim, and supported sign-in provider; then it asks Firebase Auth whether the account is disabled or the token was revoked. The Worker looks up the normalized verified email in D1. If there is no active invited/active investor row, access is denied. On the first successful login, D1 binds that row to the token's Firebase UID using a conditional update and a unique index. Later logins must use that same UID. Admin authority also comes only from the D1 role.

After those checks, the Worker creates a random 30-minute session. D1 stores only its SHA-256 hash; the browser receives the opaque token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. The Firebase ID token is never used as the portal session. Admins receive an MFA challenge instead of a regular session and must complete the existing Worker-verified TOTP step before any admin API is available. Logout removes the D1 session and signs out of Firebase in the browser.

Firebase Auth can contain accounts that are not invited. Such accounts cannot read portal data or get a Worker session. Firebase account creation is deliberately not treated as an invite or a role grant.

### SPIF address linking and ownership proof

An investor must create a real SPHINCS+ key pair in USI before purchasing. They paste the public SPIF address shown by USI in **Account Settings** and request an ownership challenge. The Worker canonicalizes the SPIF address, enforces one address per investor and one investor per address, stores the address as `unverified`, and issues a random challenge that expires in 15 minutes. Issuing another challenge invalidates previous outstanding challenges. The signed text uses the exact canonical line order `SPHINX:SPIF-OWNERSHIP:V1`, `site`, `chain_id`, `investor_id`, `spif_address`, `challenge_id`, `nonce`, `expires_at`; USI must reject missing, repeated, reordered, unknown, or non-canonical fields. The default chain ID is Sphinx mainnet `7331`, configured server-side. The private key is never requested or sent to the portal.

The portal intentionally does not mark an address verified by format checks or by accepting a public key/signature from the browser. Verification requires `SPIF_VERIFIER_URL` and the secret `SPIF_VERIFIER_TOKEN`. `SPIF_VERIFIER` alone would be a Cloudflare Worker service-binding object; that does not directly bind to a standalone Go process, so the portal calls a fixed HTTPS URL. Run the verifier behind a private network tunnel or equivalent network controls, and require the random bearer token at the verifier too. The Worker sends `Authorization: Bearer …` to `POST /v1/verify-ownership`; missing URL/token, non-HTTPS URL, non-2xx replies, and network errors all fail closed and leave the address `unverified`.

The verifier receives the exact stored challenge, base64 signature, base64 public key, and expected address. It returns `{ "valid": true, "address": "<derived canonical SPIF address>" }` only after deriving the address from that key and cryptographically verifying the signature over the exact challenge bytes. It rejects missing or invalid authentication before parsing or processing the body, caps request/body field sizes, and avoids detailed crypto errors in unauthenticated responses. A completed invalid proof consumes that challenge. If the authenticated verifier is unavailable, the portal challenge remains retryable until expiry and the address stays unverified.

USI strictly parses the challenge, displays and confirms its site domain, chain ID, investor ID, SPIF address, nonce, and expiry, then signs the exact UTF-8 challenge bytes with the selected local key. Those bytes start with the explicit `SPHINX:SPIF-OWNERSHIP:V1` domain prefix and contain the fields in the displayed order. **No transaction timestamp or binary nonce is prepended to an ownership signature**; its nonce and expiry are text fields inside the challenge. The transaction signer retains its existing `timestamp || nonce || transaction message` format. USI exports only the signature and public key, never private key material. The Go verifier reuses the protocol SPHINCS+ implementation and returns the derived canonical address.

The Worker API endpoints are `POST /api/investor/spif/challenge` and `POST /api/investor/spif/verify`; both require the investor session and CSRF header. Proof verification is unavailable until both verifier settings are configured. Set `SPIF_VERIFIER_URL` to the HTTPS endpoint and store `SPIF_VERIFIER_TOKEN` with `npx wrangler secret put SPIF_VERIFIER_TOKEN`; never put the token in checked-in variables or frontend code. The Worker blocks payment submission and hides treasury instructions until SPIF status is verified. Claims remain disabled, and `/api/claims` returns `403` regardless of address status until a separate claim implementation is built and explicitly enabled. The current verified allocation ledger remains an internal accounting record only.

```mermaid
flowchart TD
  A[Investor creates SPHINCS+ key pair in USI] --> B[USI displays public SPIF address; private key stays local]
  B --> C[Investor submits address to portal]
  C --> D[POST /api/investor/spif/challenge with session and CSRF]
  D --> E[Worker checks address uniqueness]
  E --> F[(D1 stores unverified address and 15-minute challenge)]
  F --> G[Challenge binds site domain, chain ID, investor ID, address, nonce and expiry]
  G --> H[Investor pastes exact challenge into USI]
  H --> I[USI strictly parses and displays fields for confirmation]
  I --> J[USI signs exact UTF-8 challenge; exports signature and public key]
  J --> K[Investor submits proof to POST /api/investor/spif/verify]
  K --> L[Worker checks session, CSRF, challenge unused and expiry]
  L --> M[Worker calls HTTPS Go verifier with bearer token]
  M --> N{Verifier available?}
  N -->|No| O[Fail closed; address remains unverified; challenge retryable until expiry]
  N -->|Yes| P[Verifier checks SPHINCS+ signature and derives address from public key]
  P --> Q{Signature valid and derived address matches?}
  Q -->|No| R[Consume completed invalid challenge; address remains unverified]
  Q -->|Yes| S[(Consume challenge and mark address verified in D1)]
  S --> T[Worker returns verified address to portal]
```

The transaction signer does not use this ownership challenge format. The verifier is an external HTTPS service authenticated with `SPIF_VERIFIER_TOKEN`; no browser call reaches it directly.

### Sale-phase links and investor-specific links

An administrator generates sale-phase links from **Sale Stage Management**. Each phase (Angel, Private, or Public) has a shareable URL that opens Buy SPX with that phase preselected. These links are useful for directing investors to the right sale information; they do not create an account, authenticate anyone, or make a disabled, paused, upcoming, or closed phase available for purchase.

For a link addressed to a particular investor, an administrator opens **Investor Management**, selects the link icon on that investor's row, chooses a phase, and copies the generated URL. It includes the investor record ID as a page-personalization hint, not as a credential. The investor must still sign in, and the Worker determines the account and data access from the authenticated session. If a different investor signs in, the page asks them to switch accounts. Server-side ownership checks remain in effect for every API request.

These phase links are different from registration links: a registration link carries no secret and does not grant access. To create a new investor account, first use **Invite Investor** and share the email-specific registration URL privately; then send the appropriate phase link separately if needed. Phase URLs use the configured portal origin and the `stage` query parameter, for example `https://spx.sphinxfnd.org/buy-spx?stage=private`. An investor-specific URL also includes `investorId`.

### What login reads and writes in D1

The Worker issues and checks portal sessions; Firebase Authentication owns credential verification and password reset. `POST /api/auth/session` accepts a bearer Firebase ID token only for the exchange, validates the token and active Firebase account status, requires a verified email, then checks the D1 invite or admin row and role. A first successful login binds `users.firebase_uid`; the unique index prevents one Firebase UID from binding to multiple accounts and the conditional update prevents replacing an existing UID. The token is not stored in D1.

Investor sessions last 30 minutes, use an `HttpOnly`, `Secure`, `SameSite=Strict` cookie, and store only the token hash in `sessions`. Admins must complete Worker TOTP and use the corresponding 30-minute D1 session and CSRF token. On load, the portal requests `/api/auth/me` and `/api/portal`; the Worker scopes investor results to the authenticated investor record. Login state and portal records remain in memory rather than browser local storage.

Email/password reset is sent by Firebase Auth from the login screen or Account Settings. The Worker has no password change/reset endpoint and no password hash. Firebase's basic email/password and Google providers work on Spark; Firebase Authentication's basic features are used without Identity Platform. Firebase email delivery quotas and account limits still apply. Never turn off email verification or expose Firebase admin credentials in the browser.

New investor records begin with **Pending KYC**. An administrator must complete the project's identity checks and change the account to **Verified** before the investor can submit a payment. An unverified account can sign in, but payment submission is rejected by the Worker.

## Buying SPX: investor payment flow

### Current payment gate and manual review

The intended purchase calculation is **SPX allocation = USDT amount ÷ the selected ICO stage's SPX price**. Each stage has its own price, so the same USDT amount can yield a different SPX estimate in Angel, Private, or Public. The portal previews the selected stage's result before any transfer; on submission the Worker recalculates using the stage price from D1, stores that price snapshot and SPX amount, and the investor dashboard groups the resulting records by stage. Pending records remain pending review; only an admin-verified record counts as confirmed allocation.

This flow documents both the current closed state and the server-side sequence required if payments are explicitly enabled in a separately reviewed release. The committed configuration is `PAYMENTS_ENABLED="false"`, and seeded stages are disabled with zero prices and limits. Therefore investors currently cannot submit real payments; no transfer should be made. A displayed calculator value is only a preview and cannot be treated as a purchase or received tokens.

```mermaid
flowchart TD
  A[Investor chooses Angel, Private or Public stage] --> B[Each stage displays its configured SPX price and limits]
  B --> C[Investor enters a USDT amount]
  C --> D[Preview: USDT amount divided by selected stage price]
  D --> E[Show estimated SPX for the selected stage]
  E --> F{Payments enabled exactly true?}
  F -->|No: current configuration| G[Show payments closed; block submission and approval]
  G --> H[No purchase or confirmed SPX allocation]
  F -->|Yes, after reviewed release| I{KYC and SPIF ownership verified?}
  I -->|No| J[Reject; do not show receiving instructions]
  I -->|Yes| K{Selected stage active and network configuration valid?}
  K -->|No| L[Reject submission]
  K -->|Yes| M[Investor sends USDT directly to configured treasury]
  M --> N[Investor submits chain, asset, amount, sender and transaction hash]
  N --> O[Worker validates request and recalculates from D1 stage price]
  O --> P[Store price snapshot, calculated SPX and Pending status]
  P --> Q[Investor dashboard shows this record under its ICO stage as pending]
  Q --> R[Admin checks transfer on the official block explorer]
  R --> S{Admin review with note}
  S -->|Approve| T[Store Verified status and audit record]
  T --> U[Before mainnet: dashboard shows future SPX for this stage]
  U --> V[No token transfer before mainnet; this is a future allocation]
  S -->|Reject| W[Store Rejected status and audit record]
  W --> X[Dashboard excludes rejected SPX from confirmed stage totals]
```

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

### Claim endpoint: current behavior

```mermaid
flowchart TD
  A[Investor opens allocation or claim area] --> B[Worker reads only this investor's D1 allocation records]
  B --> C[Portal displays internal ledger totals and statuses]
  A --> D[Portal sends POST /api/claims]
  D --> E[Worker returns 403 because claiming is disabled]
  E --> F[No wallet signing, claim transaction, token transfer or claim record]
  C --> G[Verified allocation is internal accounting data only]
```

The diagram above describes current behavior. Before mainnet, the investor dashboard shows the **number of future SPX allocated per ICO stage** from verified USDT purchases. That number is an allocation estimate/ledger record, not SPX held in the investor's wallet. The current portal has no claim operation to complete.

### Intended investor claim flow after mainnet launch

This is the target flow requested for mainnet; it is **not implemented or enabled in this repository**. It depends on the mainnet pool and claim protocol supporting SPHINCS+ proof validation and stage-linked purchase allocations. Until that protocol is implemented, audited, and released, `/api/claims` continues to return `403`.

```mermaid
flowchart TD
  A[Before mainnet: investor dashboard shows future SPX by Angel, Private and Public stage] --> B[Investor's Verified purchases define each stage allocation]
  B --> C[No claim action or token transfer is available before mainnet]
  D[Mainnet and audited pool claim feature are officially enabled] --> E[Investor signs in and reviews final Verified allocation per stage]
  E --> F[Investor selects a stage and amount available to claim]
  F --> G[USI signs the claim request with the investor's SPHINCS+ private key]
  G --> H[Portal sends signed claim request and stage purchase reference to pool]
  H --> I[Pool checks signature against the SPIF address linked to that investor's purchase and stage]
  I --> J{Valid proof, eligible allocation and unclaimed amount?}
  J -->|No| K[Reject claim; allocation remains unclaimed]
  J -->|Yes| L[Pool records claimed amount and prevents replay or over-claim]
  L --> M[Pool distributes SPX on the announced mainnet]
  M --> N[Portal displays claimed amount and transaction reference by stage]
```

The allocation screens show ledger records. Only `Verified` payments count toward confirmed allocations. Pending payments are shown as pending verification; rejected payments do not count. Each accepted record uses the server-calculated amount and the stage-price snapshot stored when it was submitted.

### Current mainnet and claim status

**Investors cannot currently claim or receive SPX through this portal.** The mainnet status is `Coming Soon`, distribution is `Pre-Launch Locked`, and claiming and distribution flags are off. There is no claim form, claim API, wallet connection/signing flow, token transfer, or claim/distribution database table. A verified allocation is an internal ledger entry only. It is not an on-chain token balance, proof that tokens have been minted, or a promise that this portal can distribute them.

### What must happen before claims are offered

Mainnet claiming is a future capability and must not be described as available until it has been designed, implemented, audited, and announced. Before launch, the project must publish the official network and token contract, implement and audit the pool's SPHINCS+ validation against each stage-linked SPIF purchase, finalize eligibility and partial-claim rules, reconcile verified investments into the pool, and test the complete process. The current sender-wallet field is user-submitted information; it does not prove wallet ownership and must not automatically be treated as a verified claim destination.

After a future claim feature is formally enabled, the intended investor journey is:

1. The project announces the official mainnet network, token contract, claim method, and verified instructions through official Sphinx channels.
2. The investor signs in and reviews the final **Verified future SPX allocation for each purchase stage**.
3. The investor uses USI to sign the claim request with the SPHINCS+ private key for the SPIF address linked to that purchase. The mainnet pool validates the proof against the purchase and stage, checks the remaining unclaimed amount, prevents replay, and distributes only the eligible SPX amount.
4. The portal displays claimed and remaining amounts per stage only after it receives a confirmed result from the implemented mainnet pool. Investors verify receipt on the official block explorer.

Until an official claim feature and announcement exist, do not send funds to a claim address, sign an unknown transaction, share a private key/seed phrase, or rely on unofficial claim links. The portal itself never holds wallet keys.

## What is stored in D1

The schema is defined by [`../migrations/0001_portal_auth.sql`](../migrations/0001_portal_auth.sql) through [`../migrations/0005_firebase_portal_auth.sql`](../migrations/0005_firebase_portal_auth.sql). The configured database is `sphinx-ico-portal`; its ID is in the root `wrangler.json`.

| Table | What it stores |
| --- | --- |
| `users` | Verified login email, Firebase UID binding, display name, D1 role, investor link, account state, and creation time. No password hash is stored. |
| `sessions` | Hash of each session token, user ID, creation time, and expiry. The raw cookie token is not stored. |
| `login_attempts` | Hashed keys and windows used by Worker operations such as invite creation and SPIF actions. Firebase handles password sign-in protections. |
| `admin_bootstrap_guard` | One-time guard that prevents bootstrapping a second initial administrator. |
| `investors` | Investor identity, wallet preferences, optional SPIF address plus `unverified`/`verified` ownership status, account/KYC state, investor type, and notification preferences. |
| `spif_link_challenges` | Exact challenge text, investor/address binding, expiry, and one-use timestamp. The private key is never stored. The investor table stores the address and `unverified`/`verified` status. |
| `sale_stages` | Stage name, price, status, date window, minimum/maximum payment, allocation cap, and description. Seeded stages begin disabled with zero values. |
| `investments` | Investor, stage, chain, asset, case-insensitive transaction hash, amount, price snapshot, calculated allocation, treasury/sender addresses, review state, reviewer, timestamps, and notes. A unique constraint prevents duplicate chain/hash submissions. |
| `portal_config` | Server-side payment flag, treasury receiving-address configuration, and disabled claims/distribution flags. Real payments start off. |
| `audit_events` | Append-only record of portal actions, actor, target, time, and details. Database triggers reject updates and deletes. |
| `support_tickets` | Investor support messages, topic, status, and creation time. |
| `notifications` | Investor/admin portal notifications and read timestamps. |

Firebase password credentials are stored and managed by Firebase Auth, not D1. D1 stores Firebase UID bindings and only hashes of Worker session/setup tokens. Payment records contain investor-submitted transaction references and personal account details, so restrict D1 access to authorized operators and protect backups and exports.

## What administrators can do

Administrators can:

- Create D1 email allowlist invites, edit investor details, and suspend or reinstate investor access. Users request password reset through Firebase; admins do not issue password links.
- Configure sale stages, dates, prices, investment limits, and allocation caps.
- Configure receiving and token-contract addresses for supported networks.
- Keep real payment submissions off, or explicitly enable the server-side gate after the required testing and review.
- Review pending payments manually, add approval/rejection notes, and inspect the audit log.
- Read support tickets and update their status.

Admin actions are checked in the Worker and recorded in the append-only audit log. Investors can update only their own profile, submit their own support request, and read their own portal data and notifications.

## First administrator and deployment

The first administrator is provisioned with a one-time Worker endpoint; no default credentials are included. D1 already has a configured ID in `../wrangler.json`. Confirm it is the intended database before running remote commands.

### Worker-enforced administrator TOTP

#### ICO fund-management admin: first enrollment and later login

```mermaid
flowchart TD
  A[Operator runs setup-token script for BOOTSTRAP_ADMIN_EMAIL] --> B[Script emits raw single-use token and D1 insert command]
  B --> C[(Operator inserts only token hash and expiry into D1)]
  B --> D[Operator delivers raw token out of band]
  D --> E[Admin signs in to Firebase with verified, active account]
  E --> F[Admin opens adm.sphinxfnd.org/login?bootstrap=1]
  F --> G[Worker validates Firebase token, configured email and unused setup token]
  G --> H[Worker starts TOTP enrollment and returns one-time secret]
  H --> I[Admin scans local QR or enters key in Google Authenticator]
  I --> J[Admin submits first six-digit TOTP code]
  J --> K{Code valid?}
  K -->|No| H
  K -->|Yes| L[(D1 stores encrypted TOTP secret, recovery-code hashes and admin role)]
  L --> M[Worker displays recovery codes once]
  M --> N[Later login: Firebase token validation and D1 admin-role check]
  N --> O[Worker issues short-lived MFA challenge]
  O --> P[Admin submits fresh TOTP code]
  P --> Q{Code valid and unused?}
  Q -->|No| P
  Q -->|Yes| R[(Worker stores hashed 30-minute session in D1)]
  R --> S[Worker sets HttpOnly Secure SameSite=Strict cookie and CSRF token]
  S --> T[Admin API calls require session, role, origin and CSRF checks]
```

The setup token is not an administrator password. Only its hash is stored in D1; the token is single-use and expires. Admin APIs remain unavailable until TOTP is confirmed and the Worker issues its session. The blog editor has its own allowlist and separate setup sequence, shown in the [root README](../README.md#blog-administration-firebase-sign-in-worker-totp-and-d1).

ICO admin sign-in requires a verified Firebase email, active Firebase account, matching D1 admin role, and a recent sign-in, followed by Worker TOTP. Blog admin sign-in requires verified Google Firebase sign-in, active Firebase status, its D1 UID allowlist row, and TOTP. The Worker issues a 30-minute server-side session only after TOTP. Admin mutations require same-origin requests and the CSRF token. MFA secrets are encrypted in D1 using the environment-specific `MFA_ENCRYPTION_KEY` Worker secret. Recovery codes are displayed once and stored only as hashes.

Issue a single-use setup token out of band; never send it through the same channel as the Firebase account. Sign in with the verified admin Firebase account at `https://adm.sphinxfnd.org/login?bootstrap=1` for the initial production ICO admin, or use the existing-admin enrollment flow. Enter the setup token, then enter the one-time secret in Google Authenticator and confirm with a current six-digit code. Enrollment activates only after that code passes. Keep a separate encryption key in a password manager for each environment. For a lost phone, follow the audited reset procedure in `RELEASE_RUNBOOK.md`; verify identity out of band, revoke sessions and old credentials, issue a fresh setup token, and require a new enrollment. Never bypass the Worker’s MFA checks or reset based only on email access.

1. Enable Firebase Authentication **Email/Password** and **Google** providers in the `sphinx-fnd` project (Spark plan). Add `spx.sphinxfnd.org`, `adm.sphinxfnd.org`, `spx-staging.sphinxfnd.org`, `adm-staging.sphinxfnd.org`, and `localhost` under Authentication → Settings → Authorized domains. Keep email verification enabled and review Firebase email templates and quota. Do not enable Identity Platform.
2. Install dependencies and build the portal:

   ```sh
   npm ci --prefix ico-portal
   npm run lint --prefix ico-portal
   npm run build --prefix ico-portal
   ```

3. Set only the active Worker secrets: `MFA_ENCRYPTION_KEY` and, when the external verifier is configured, `SPIF_VERIFIER_TOKEN`. Firebase project ID and web API key are public Firebase configuration; `BOOTSTRAP_ADMIN_EMAIL` is a Worker variable. Worker password hashing and password-link flows have been removed.
4. Apply all pending migrations, including `0005_firebase_portal_auth.sql`, then deploy only through the approved release runbook. The migration adds `firebase_uid`, creates a unique UID index, drops `password_hash`, and removes the old token-link table. Confirm a backup exists before applying it to an existing D1 database.
5. For first ICO admin provisioning, create a short-lived D1 setup token bound to the configured bootstrap email with `node scripts/create-admin-mfa-setup-token.mjs ico <bootstrap-email> production`. Sign in to Firebase using that exact verified email, open `https://adm.sphinxfnd.org/login?bootstrap=1`, enter the setup token, configure Google Authenticator, and enter its first code. Save the one-time recovery codes. The Worker creates the D1 admin row with the Firebase UID and does not accept an admin password. For an existing admin recovery, an operator must independently verify identity, revoke old MFA sessions/credentials, issue a setup token bound to the D1 user ID, and the admin signs in before starting enrollment.
6. For staging, use the separate staging D1 database and `node scripts/create-admin-mfa-setup-token.mjs ico <bootstrap-email> staging`. Never reuse production setup tokens or MFA encryption keys.
7. Test email/password login, Google login, email verification rejection, D1 invite denial, first UID binding and UID mismatch, admin TOTP, logout, account disable/revocation rejection, and the payment gate in staging. `PAYMENTS_ENABLED` remains `false` in this repository.

The blog primary editor is provisioned separately from the ICO admin. The first editor signs in at `https://sphinxfnd.org/admin/blog` with verified Google sign-in and copies the displayed Firebase UID. An operator runs `node scripts/create-admin-mfa-setup-token.mjs blog <FIREBASE_UID> production`, executes the D1 insert command it prints, and sends the raw token out of band. The Worker creates the primary editor's D1 allowlist row only when that exact Google identity submits the unused token. The primary editor then enrolls TOTP and can grant or revoke other editors from the CMS. A delegated editor's D1 row must exist before the editor can authenticate CMS actions.

These commands are instructions only; running the remote migration or deployment changes Cloudflare resources.

## Local validation

The Worker tests use Node 22 or later and an in-memory SQLite-backed D1 test double:

```sh
node --test worker/portal.test.mjs
```

The security coverage includes removed legacy password endpoints, Firebase signature/issuer/audience/expiry/provider/email-verification checks, disabled/revoked account rejection, D1 email allowlist and UID binding/mismatch cases, wrong and reused TOTP codes, recovery-code/session expiry, investor denial on admin endpoints, investor data scoping, duplicate transaction hashes, append-only audit behavior, and SPX subdomain SPA routing. The dedicated admin-host asset routing and first-blog-admin bootstrap still need targeted automated tests before production release. Admin enrollment displays a manual TOTP key and URI; verify the full experience in staging before production use.

Portal type-check and build:

```sh
cd ico-portal
npm ci
npm run lint
npm run build
```

Local tests do not verify Cloudflare production bindings, deployed CPU usage, block-explorer decisions, legal readiness, or live payment behavior. Do not describe the portal as production-ready until those items have been tested in a controlled staging environment.
