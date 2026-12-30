# Security Policy & Threat Model

This document reflects the security controls **currently implemented in the repository code**.

- **Production backend:** Cloudflare Worker (`worker/main.js`) + D1 (`sphinx-ico-portal`), configured in `wrangler.json` with **`PAYMENTS_ENABLED="false"`**, **`compatibility_flags: ["nodejs_compat", "fetch_redirect_error"]`**, **`workers_dev: false`**, and **`preview_urls: false`**.
- **Staging environment:** Separate Worker (`website-staging`), D1 (`sphinx-ico-portal-staging`), Firebase project (`sphinx-fnd-staging`), Turnstile site key (`0x4AAAAAAHE7smpoyvUkBLob`), and `WEBAUTHN_RP_ID` (`treasury-staging.sphinxfnd.org`), with `PORTAL_AUTH_ENABLED="true"`, `PAYMENTS_ENABLED="false"`, **`workers_dev: false`**, and **`preview_urls: false`**. Any request hitting a `*.workers.dev` host returns `404` on `/api/*` and `308` redirects pages to `https://sphinxfnd.org`. Tests reject production/staging project-ID and `WEBAUTHN_RP_ID` reuse.
- **Treasury perimeter:** There is **no network-level gate** (no Cloudflare Access) in front of `treasury.sphinxfnd.org`. Owner access is enforced at the application layer only (Firebase UID allowlist `OWNER_FIREBASE_UIDS`, Turnstile `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`, 128-bit passphrase, TOTP, two distinct passkeys, fresh single-use passkey assertion bound to every state-changing `/api/admin/*` action, rate limits/lockout, CSRF, and secure sessions).
- **Owner authorization & passkeys:** The Worker enforces `OWNER_FIREBASE_UIDS` (exact comma-separated UID match, fails closed when missing/empty), requires two distinct passkeys during Owner registration before marking the account registered, requires a passkey assertion before creating any Owner session, removes `OWNER_REQUIRE_PASSKEY` (always enforced), enforces a single-use action-bound passkey grant (`X-Owner-Action-Grant`) on every state-changing `/api/admin/*` call, and implements a 24-hour Owner lost-factor recovery hold (`migrations/0010_owner_passkeys_and_stepup.sql`).
- **CI / Security workflows:** `.github/workflows/ci.yml` runs `npm test`, `npm run lint`, and `npm run build:ci`; `.github/workflows/security.yml` runs SHA-256-pinned MIT `gitleaks` CLI `v8.30.1` (`--redact --gitleaks-ignore-path .gitleaksignore`, no license secret needed), CodeQL, `npm audit`, and `dependency-review-action`.
- **Release state:** Staging migrations `0001`–`0010` are applied and staging Owner registration/passkeys/login/dashboard have been exercised live. Verify remote production migration status (`0009`–`0010`) before any production release. No commit, push, deploy, migration, or reset is authorized by this document.
- **Staging Firestore:** Owner reports `main/firestore.rules` was deployed to `sphinx-fnd-staging` and compiled/released successfully. Do not redeploy without a new request. Production rules were not deployed.
- **Express backend (`main/server.ts`):** Money and login routes (`/api/auth/hardened` and `/api/ico`) are **disabled in production** (`503 EXPRESS_PORTAL_DISABLED_IN_PRODUCTION`) unless `ENABLE_EXPRESS_PORTAL_API=true`.
- **No treasury addresses or xpubs exist yet:** Zero sample, placeholder, or test addresses are used in production. Worker and UI show **"Not yet available"** for any unconfigured asset or network and reject quotes and orders (`403` while `PAYMENTS_ENABLED="false"`, `503 TREASURY_NOT_CONFIGURED` when treasury/xpub is unset).
- **Seller pools & batches:** All seller pools are blank (`[]`), and **no batch can open** on either backend (`409 SELLER_POOLS_REQUIRED`). Claiming is disabled.

## Feature Security & Implementation Status

| Feature | Worker (`worker/`) | Express (`main/server/`) | Live in production | Tested |
| --- | --- | --- | --- | --- |
| **Argon2id hashing** | **Yes** (`worker/auth-crypto.js`, `@noble/hashes/argon2.js` Argon2id `m=19456, t=2, p=1` keyed with `AUTH_PEPPER` + `AUTH_PEPPER_VERSION`); legacy HMAC passphrase/recovery hashes are rejected. | Yes (`hash-wasm` Argon2id in `main/server/crypto/hashes.ts`) | Requires migrations `0009`–`0010` | Yes (`worker/portal.test.mjs`) |
| **Investor registration & login (Google + 128-bit passphrase + TOTP + 10 × 80-bit codes)** | **Yes** (`worker/investor-auth.js`, `worker/auth-crypto.js`, migration `0007`, invitation-only D1 allowlist, Turnstile, progressive D1 lockout, rate-limited recovery-code regeneration, atomic 48h hold completion, legacy sessions blocked) | Yes (Express, disabled in prod) | Requires remote verification | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`) |
| **Owner WebAuthn passkeys & step-up** | **Yes** (`worker/owner-auth.js`, `worker/governance.js`, migration `0010`): two distinct passkeys required during registration, pre-session passkey login, `OWNER_REQUIRE_PASSKEY` removed (always required), single-use action-bound assertion for every state-changing `/api/admin/*` request, 24-hour Owner lost-factor recovery hold, exact per-environment `WEBAUTHN_RP_ID`/`origin` (`treasury.sphinxfnd.org` vs `treasury-staging.sphinxfnd.org`). | Separate Express implementation (disabled in prod) | Staging verified live; production requires migrations `0009`–`0010` | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`) |
| **48-hour investor lost-factor hold** | **Yes** (`worker/investor-auth.js`, D1 `recovery_holds`) | Yes (`LOST_FACTOR_HOLD_MS`) | Not live-verified | Yes (`worker/portal.test.mjs`) |
| **2-approval 24-hour treasury timelock** | **Yes** (`worker/governance.js`, D1 `treasury_proposals`; direct `PUT /api/admin/config` wallet/contract/xpub edits return `409 TREASURY_TIMELOCK_REQUIRED`) | Yes (`TREASURY_TIMELOCK_MS`; direct `PUT /owner/treasury` returns `409`) | Not live-verified (migrations `0006`–`0007` pending remotely) | Yes (`worker/portal.test.mjs`, `ico-security.test.ts`, `stress-hardening.test.ts`) |
| **Durable auth & ledger persistence** | Yes (D1 SQLite, migrations `0001`–`0007`) | Yes (`auth-store.json` + `ico-ledger.json` atomic `0600` writes in `SPHINX_DATA_DIR`) | Worker D1 configured (not live-verified from this container); Express disabled in prod | Yes (real subprocess restart + D1 tests) |
| **BTC / ETH / ZEC / USDT verifiers** | **Yes** (`worker/ico-checkout.js`: atomic D1 index, single-credit output lock `ico_credited_outputs`, 15m quote lock, reorg holds, HTTPS-only, `redirect: 'error'`, `AbortSignal.timeout(8000)`, private/local IP block, ZEC dual-source independent hosts) | Yes (`btcWatcher.ts`, `depositWatcher.ts`) | No (`PAYMENTS_ENABLED="false"`; no xpubs set; Express disabled in prod) | Mocked unit & route tests (`worker/portal.test.mjs`). **No funded testnet deposit txid tested.** |
| **Investor & Owner dashboards** | Yes (`ico-portal/`) | Yes (`InvestorIcoDashboard.tsx`, `OwnerIcoDashboard.tsx`) | Worker routes configured (not live-verified from this container); Express disabled in prod | Worker & Express API tests + TypeScript lint |
| **Blank seller pool guard** | Yes (`409 SELLER_POOLS_REQUIRED` on `PUT /api/admin/stages` and `POST /api/investor/quote`) | Yes (`409 SELLER_POOLS_REQUIRED` + disk reload guard) | Yes | Yes |
| **SPX claiming** | Disabled (`403`) | Disabled by default (`mainnetLaunched: false`, `claimEnabled: false`) | No | Yes |
| **SPHINCS+ login verification** | **Not used in login** (optional `/api/investor/spif/verify` fails closed `503` without `SPIF_VERIFIER_URL`/`SPIF_VERIFIER_TOKEN`; Go verifier enforces `SPHINXHASH-128s-robust` 32 B key / 4,864 B sig & `investor*` domains) | **Not used in login** (`/investor/bind-key` returns `503 WALLET_VERIFIER_UNAVAILABLE`; `normalizePublicKeyHex` requires exact 32 bytes) | No | Worker unconfigured `503` test (`portal.test.mjs`) & `main/test/public-key-hex.test.ts` |

## Secret & Data Storage

- **Cloudflare Worker (`worker/`):** Passphrases and recovery codes use Argon2id keyed with the Worker pepper in current code; legacy HMAC hashes are rejected. TOTP secrets use AES-256-GCM. Owner membership is determined by the server-side Firebase UID allowlist. Production and staging use separate D1 IDs in config; staging auth is disabled while its Firebase project is shared/unconfirmed. There is no Cloudflare Access or other network-level gate in front of Treasury.
- **Express (`main/server/`):** Disabled in production unless `ENABLE_EXPRESS_PORTAL_API=true`. Passphrases (128-bit CSPRNG via `@scure/bip39` → `crypto.getRandomValues`) & recovery codes (`crypto.randomBytes`, 60.00 bits exact) hashed with salted Argon2id (no server-side pepper); TOTP secrets encrypted with `AUTH_KEY_ENCRYPTION_SECRET`.
- **Firestore (`main/firestore.rules`):** Read-only legacy published blog posts; all writes and other reads denied.
- **Env variable names only:** See [`README.md`](README.md#environment-variable-names-only). Never commit secret values.

## Known Gaps & Unresolved Items

1. **No funded testnet deposits or staging deploy from this container:** This environment lacks Cloudflare credentials and funded testnet wallets. **Zero funded testnet deposit txids exist yet** for BTC, ETH, ZEC, or USDT.
2. **Remote / Linux runtime verification pending:** Owner passkey flows, Turnstile server verification, staging separation checks, and migrations `0001`–`0010` pass in local Node tests; live Cloudflare Workers runtime (Linux CI / remote) and live Turnstile challenges have not been executed yet.
3. **Real-wallet `xpub` verification pending:** `worker/ico-checkout.js` supports `BTC_WATCH_ONLY_XPUB`, `ZEC_WATCH_ONLY_XPUB`, `EVM_WATCH_ONLY_XPUB`, and `TRON_WATCH_ONLY_XPUB` (or D1 via 2-approval 24h timelock), but none are configured yet and real-wallet address matching is pending.
4. **Workers CPU plan requirement:** Local HD derivation measured `~14.05 ms` (exceeds Workers Free `10 ms` CPU cap; fits Workers Paid). Subrequests (`1` per quote, `2–3` per verify) and gzip bundle size (`182.78 KiB` prod / `182.95 KiB` staging) fit within Free and Paid limits.
5. **Seller pools blank:** No batch or quote can open until approved seller allocations matching the batch cap are confirmed.
6. **Unresolved supply mismatches (no fix chosen):**
   - **Mismatch A:** `tokenomics.ts` declares `1,240,000,000 SPX` Genesis supply, while its listed pools sum to `1,040,000,000 SPX` (missing the `200M` Reserve/Unsold row shown in `fnd/index.html`).
   - **Mismatch B:** Batch caps sum to `750,000,000 SPX` (`200M + 250M + 300M`), while the 6 sellable pools total `650,000,000 SPX` (`public_ico_pool` is `200M` vs Batch 3 cap `300M`).
   - **Mismatch C:** `fnd/index.html` shows `200,000,000 SPX` sold (`30M @ $0.06`, `70M @ $0.24`, `100M @ $0.36` = `$50.4M`), conflicting with `750M` batch caps and `$0.528` Batch 3 price.
7. **SPHINCS+ proof-of-possession:** Not used in login on either backend.
8. **Example rates disclaimer:** Worked calculation rates (`BTC = $49,800`, `ETH = $1,600`, `ZEC = $800`) are **examples only**, not live quotes.
9. **Worker investor/Owner auth (local code and tests):**
   - Google Sign-In (`google.com`) is enforced on `investor.sphinxfnd.org` and `treasury.sphinxfnd.org` via `worker/firebase-auth.js`; `password` tokens are rejected (`401`). `RS256` is used strictly for upstream Google/Firebase ID token verification (not Sphinx-native crypto).
   - Investors complete a strict 4-step registration (Google → 128-bit passphrase shown once + `.txt` ack + server-checked re-entry → TOTP → 10 × 80-bit recovery codes + `.txt` ack) and 3-step login (Google → passphrase → TOTP; recovery code replaces TOTP only). Legacy sessions and unenrolled investors are rejected (`401`) on every investor route.
   - Recovery codes are single-use. Current passphrase and recovery hashes use Argon2id keyed with `AUTH_PEPPER`; legacy HMAC passphrase/recovery hashes fail closed. Production migration `0009` remains pending.
   - Browsers cannot cryptographically prove `.txt` writes to disk; `downloaded: true` / `confirmed: true` are client-acknowledged flags enforced by the server state machine.

## Incident Response

1. Keep `PAYMENTS_ENABLED="false"` on Worker deployments and pause any active batch (`status: 'Paused'`).
2. Revoke compromised sessions (`POST /logout-all` or revoke D1 `sessions` rows) and cancel pending treasury proposals or 48-hour recovery holds.
3. Export D1 backup + Time Travel bookmark (see [`RELEASE_RUNBOOK.md`](RELEASE_RUNBOOK.md)) and archive Express audit logs outside the repo with `0600`/`0700` permissions.
4. Rotate compromised secrets (`AUTH_PEPPER`, `AUTH_PEPPER_VERSION`, `MFA_ENCRYPTION_KEY`, `SPIF_VERIFIER_TOKEN`, `AUTH_KEY_ENCRYPTION_SECRET`) and re-enroll TOTP/passkeys only after out-of-band identity verification.

## Reporting a Vulnerability

- **Security Contact:** `[SECURITY_CONTACT_EMAIL]` *(placeholder — replace before launch)*
- Report privately with affected endpoint/host, reproduction steps, and redacted logs. Do not access other users' data or test against production funds.

## Worker Route Security Audit Matrix

Every route in `worker/` was audited for authentication, authorization, CSRF, input validation, rate limiting, and ownership/IDOR checks:

| Route Group | Auth / Authz | CSRF | Input Validation | Rate Limit | Ownership / IDOR |
| --- | --- | --- | --- | --- | --- |
| `GET /api/health`, `GET /api/blog*`, `GET /api/public/treasury` | Public read-only (zero PII/secrets) | N/A (`GET`) | Slug regex, bounded `limit` | Cloudflare edge | No user data returned |
| `POST /api/auth/investor/register/*`, `login/*`, `recovery-hold*` | Google ID token (`google.com`) + sequential flow cookie | Origin + `Sec-Fetch-Site` + `X-Portal-Request: 1` | BIP-39 12w, 6-digit TOTP, 16-char code, body size cap | D1 IP rate limit (`15`/`30`/`10` per 15m) + progressive account lockout + 5-try flow cap | Scoped to `flow.user_id` & bound `firebase_uid` |
| `POST /api/auth/recovery-hold*`, `/api/auth/passkey/*` | Authenticated portal user (`google_passphrase_mfa` or admin TOTP) | Origin + `Sec-Fetch-Site` + `X-Portal-Request: 1` + admin `X-CSRF-Token` | Reason length, CBOR/WebAuthn origin + RP ID + `signCount` | D1 user rate limit (`5`/`10`/`20` per 15m) | Scoped to `user.id` |
| `/api/admin/blog*` | **Removed (`404`; `403` cross-origin)** | `sameOrigin` + `X-Portal-Request: 1` | N/A | N/A | Blog authoring CMS removed; `worker/blog-data.js` is public read-only (`GET /api/blog*`) |
| `GET /api/portal`, `GET /api/investor/orders` | Authenticated investor or TOTP admin | N/A (`GET`) | N/A | Edge | Filtered strictly by `investor_id = user.investorId` for investors |
| `POST /api/investor/spif/challenge`, `/verify` | Investor only (`role != 'admin'`) | Origin + `Sec-Fetch-Site` + `X-Portal-Request: 1` | Normalized SPIF format, single-use 15m challenge | `5`/`10` per 15m | Scoped to `user.investorId` |
| `POST /api/quote*`, `POST /api/payments`, `POST /api/investor/orders/:id/verify` | Investor (verified + verified SPIF) | Origin + `Sec-Fetch-Site` + `X-Portal-Request: 1` | Asset/network/decimal BigInt, tx hash regex, kill switch **before** `PAYMENTS_ENABLED` | `20`/`15`/`30` per 15m | `order.investor_id === user.investorId` (`403` otherwise) |
| `PATCH /api/investor/profile`, `POST /api/support`, `POST /api/notifications*` | Investor or admin | Origin + `Sec-Fetch-Site` + `X-Portal-Request: 1` | Field lengths, allowed networks, null-byte check | `20`/`10` per 15m on profile/support | Scoped to `user.investorId` |
| `POST /api/admin/ops/*`, `/api/admin/treasury/proposals*`, `/api/admin/recovery-holds*`, `/api/admin/*` | Admin + TOTP session + Firebase UID allowlist + `>=2` passkeys | Origin + `Sec-Fetch-Site` + `X-Portal-Request: 1` + `X-CSRF-Token` + single-use action-bound `X-Owner-Action-Grant` on state-changing requests | Schema/wallet/xpub (`xprv` rejected), reason required | `10`/5m on drain, `8`/15m on invites | Distinct 2-approver check on treasury proposals; mandatory fresh passkey step-up enforced on every mutation |

## Dependency Vulnerability Audit (`bun audit`)

- Before upgrade: **37 vulnerabilities (`1` critical, `23` high, `13` moderate)** — primarily transitive dependencies of `firebase-tools@14.19.0` (`tar`, `basic-ftp`, `csv-parse`, `stream-json`, `glob`, `zod`, `uuid`).
- After upgrading `wrangler` (`4.173.1` → `4.177.0`) and `firebase-tools` (`14.19.0` → `16.0.1`): **3 moderate vulnerabilities (`0` critical, `0` high)** — all dev-only transitive `glob` / `minimatch` packages inside `firebase-tools` and `eslint` (not bundled into the Worker or frontend runtime).

## Automated Verification (This Session)

| Suite | Command | Result |
| --- | --- | --- |
| Worker, shared & script tests | `node --test worker/*.test.mjs shared/*.test.mjs scripts/*.test.mjs` | **64/64 PASS** (after removing obsolete blog-admin CMS tests; `main/test/public-key-hex.test.ts` **1/1 PASS**) |
| TypeScript lint | `npm run lint` | **PASS** (`main` and `ico-portal`) |
| Gitleaks Git history scan | `gitleaks git --redact --no-banner --gitleaks-ignore-path .gitleaksignore .` | **PASS** (0 leaks) |
| Firestore rules emulator tests | `npm --prefix main run test:firestore-rules` | **PASS** (owner-verified in local Terminal) |
