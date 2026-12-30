# SPX ICO Portal

This document describes the investor and administrator portals as currently implemented in the repository.

> **Production backend notice:** Production is the **Cloudflare Worker (`worker/main.js`) + D1 (`sphinx-ico-portal`)** configured in `wrangler.json` with **`PAYMENTS_ENABLED="false"`**. Express money and login routes (`main/server.ts` `/api/auth/hardened` and `/api/ico`) are **disabled in production** (`503 EXPRESS_PORTAL_DISABLED_IN_PRODUCTION`) unless `ENABLE_EXPRESS_PORTAL_API=true` is explicitly set.
>
> **No treasury addresses or xpubs exist yet.** No sample, placeholder, or test addresses are used in production. Both Worker and UI show **"Not yet available"** for any asset or network without a configured treasury and reject quotes and orders for it (`403` while `PAYMENTS_ENABLED="false"`, `503 TREASURY_NOT_CONFIGURED` when treasury is unset). All seller pools are **blank (`[]`)** and **no batch can open** on either backend (`409 SELLER_POOLS_REQUIRED`). Claiming is disabled.

## Feature Status Matrix (Verified Against Current Code)

| Feature | Worker (`worker/`) | Express (`main/server/`) | Live in production | Tested |
| --- | --- | --- | --- | --- |
| **Argon2id passphrase & recovery codes** | **Yes in local code** (`worker/auth-crypto.js`, Argon2id keyed with `AUTH_PEPPER` + `AUTH_PEPPER_VERSION`; legacy HMAC hashes rejected). Verify Workers runtime CPU/memory on Linux/staging before release. | Yes (`hash-wasm` Argon2id) | Not live-verified (migrations `0009`–`0010` pending) | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`) |
| **Investor registration & login (Google + 128-bit passphrase + TOTP + 10 × 80-bit codes)** | **Yes** (`worker/investor-auth.js`, `worker/auth-crypto.js`, `InvestorAuthWizard.tsx`, migration `0007`, D1 invitation-only allowlist, progressive lockout, legacy sessions blocked) | Yes (Express, disabled in prod) | Not live-verified | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`) |
| **Owner WebAuthn passkeys & step-up** | **Yes** (`worker/owner-auth.js`, `worker/governance.js`, migration `0010`, pure Web Crypto ES256/RS256, 2 distinct passkeys required at registration, pre-session passkey login, always-on single-use action-bound grants, 24-hour Owner recovery hold, per-environment `WEBAUTHN_RP_ID`) | Yes (`/webauthn/*`, Express disabled in prod) | Not live-verified (migrations `0009`–`0010` not applied) | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`) |
| **48-hour lost-factor hold** | **Yes** (`worker/governance.js` + `worker/investor-auth.js`, D1 `recovery_holds`, owner review required) | Yes (`LOST_FACTOR_HOLD_MS`, owner review required) | Not live-verified (migrations `0006`–`0007` pending remotely) | Yes (`worker/portal.test.mjs`, `hardened-auth.test.ts`) |
| **2-approval 24-hour treasury timelock** | **Yes** (`worker/governance.js`, D1 `treasury_proposals`; direct `PUT /api/admin/config` wallet/contract/xpub mutation returns `409 TREASURY_TIMELOCK_REQUIRED`) | Yes (`TREASURY_TIMELOCK_MS`; direct `PUT /owner/treasury` returns `409`) | Not live-verified (migrations `0006`–`0007` pending remotely) | Yes (`worker/portal.test.mjs`, `ico-security.test.ts`, `stress-hardening.test.ts`) |
| **BTC checkout (`Bitcoin (Native SegWit)`)** | **Yes** (`worker/ico-checkout.js`, atomic D1 counter, single-credit output lock, 3 confs, reorg hold) | Yes (watch-only `xpub`, `btcWatcher.ts`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled) | Mocked unit & route tests (`worker/portal.test.mjs`). **No funded testnet deposit txid tested.** |
| **ETH checkout (`Ethereum (ETH)`)** | **Yes** (`worker/ico-checkout.js`, atomic D1 counter, single-credit output lock, 12 confs, reorg hold) | Yes (watch-only `xpub`, `verifyEvmDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled) | Mocked unit & route tests. **No funded testnet deposit txid tested.** |
| **ZEC checkout (`Zcash (Transparent)`)** | **Yes** (`worker/ico-checkout.js`, dual-source independent HTTPS verifier, gap limit `20`, 10 confs) | Yes (watch-only `xpub`, dual-source `verifyZecDepositOnChain`, gap limit `20`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; no live ZEC explorer URLs) | Mocked dual-source tests. **No funded testnet deposit txid tested.** |
| **USDT (ERC-20, Arbitrum, BSC 18d, Polygon)** | **Yes** (`worker/ico-checkout.js`, watch-only `xpub`, verified contracts, 18d BSC, JSON-RPC verifier) | Yes (watch-only `xpub`, verified contract, `verifyEvmDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled) | Worker route tests + mocked RPC. **No funded testnet deposit txid tested.** |
| **USDT (TRON TRC-20, 6d)** | **Yes** (`worker/ico-checkout.js`, Base58Check contract, solidified depth ≥ 19) | Yes (watch-only `xpub`, Base58Check contract, `verifyTronDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled) | Worker route tests + mocked TronGrid. **No funded testnet deposit txid tested.** |
| **Investor & Owner dashboards** | Yes (`ico-portal/` + `/api/portal`, `/api/investor/orders`, `/api/admin/*`) | Yes (`InvestorIcoDashboard.tsx`, `OwnerIcoDashboard.tsx`) | Worker/D1 configured in `wrangler.json` (not live-verified from this container); Express disabled in prod | Worker tests (`portal.test.mjs`), Express tests, TypeScript lint |
| **Blank seller pool guard** | Yes (`409 SELLER_POOLS_REQUIRED` on `PUT /api/admin/stages` `Active` and `POST /api/investor/quote`) | Yes (`409 SELLER_POOLS_REQUIRED` on `PATCH /owner/batches/:batchId`, quotes/orders, disk reload guard) | Yes (seller pools blank `[]`) | Yes (`portal.test.mjs`, `hardened-auth.test.ts`, `ico-security.test.ts`, `stress-hardening.test.ts`, `audit-requirements.test.ts`) |
| **SPX claiming** | Disabled (`403` on `/api/claims`) | Disabled by default (`mainnetLaunched: false`, `claimEnabled: false`) | No (disabled) | Yes (Worker `403` check; Express pre-mainnet `403` + simulated flow) |
| **SPHINCS+ login verification** | **Not in login** (optional `/api/investor/spif/verify` fails closed `503`; Go verifier enforces `SPHINXHASH-128s-robust` 32 B key / 4,864 B sig & `investor*` domains) | **Not in login** (`/investor/bind-key` returns `503 WALLET_VERIFIER_UNAVAILABLE`; `normalizePublicKeyHex` requires exact 32 bytes) | No | Worker unconfigured `503` test (`portal.test.mjs`) & `main/test/public-key-hex.test.ts` |

## Hosting & Audiences

- **Investor portal (production Worker + D1):** `https://investor.sphinxfnd.org/login`
- **Admin portal (production Worker + D1):** `https://treasury.sphinxfnd.org/login`
- **Dev/preview dashboards (Express, disabled in prod):** `main/src/components/ico/InvestorIcoDashboard.tsx` & `OwnerIcoDashboard.tsx`

## Registration & Login Enforcement (Worker vs. Express)

- **Google sign-in:** Enforced (`google.com` only) on **`investor.sphinxfnd.org`** and `treasury.sphinxfnd.org` via `worker/firebase-auth.js`. Firebase `password` tokens are rejected everywhere (`401`).
- **128-bit passphrase + `.txt` download + re-entry:** **Yes on the Worker** (`POST /api/auth/investor/register/start` and `/register/passphrase/verify` via `@scure/bip39` 128 CSPRNG bits; shown once, server-checked re-entry, `.txt` download acknowledgment flag).
- **Google Authenticator (TOTP) & 10 recovery codes:** **Yes for both investors and admins.** No investor session is issued until all steps pass (`sessions.auth_level = 'google_passphrase_mfa'` + enrolled `investor_auth_credentials`). Recovery codes replace **TOTP only**. Migration `0007` deletes legacy sessions and revokes old unpeppered admin recovery codes without locking out the owner (TOTP stays active + owner can regenerate fresh codes in **Admin Settings**).
- **CSPRNG & entropy per recovery code:** Worker codes (`XXXX-XXXX-XXXX-XXXX`, fixed 16 chars, 32-char unbiased alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, no case-folding/stripping) have **`80.00 bits` exact** entropy. Express codes (`XXXX-XXXX-XXXX`) have **`60.00 bits` exact**.
- **Server-side pepper:** **Yes on Worker** — passphrases and recovery codes use Argon2id keyed with Worker secret `AUTH_PEPPER` (not stored in D1 or `wrangler.json`), versioned with `AUTH_PEPPER_VERSION` (supports rotation via `AUTH_PEPPER_PREVIOUS` / `AUTH_PEPPER_PREVIOUS_VERSION` + automatic passphrase rehash). Legacy HMAC passphrase/recovery hashes are rejected.

## Authentication & SPHINCS+ Clarification

- **Login does NOT verify SPHINCS+ signatures.**
  - **Worker + D1 (`worker/`):** Google Sign-In only (`google.com`) + D1 invitation allowlist (investors) or `OWNER_FIREBASE_UIDS` (Owner) + 128-bit passphrase + Google Authenticator TOTP (single-use 80-bit recovery code replaces TOTP only) + Turnstile + progressive D1 lockout + 48-hour investor hold / 24-hour Owner hold + two Owner passkeys & mandatory action-bound WebAuthn step-up assertions.
  - **Express (`main/server/auth/`):** Disabled in production. Uses Firebase Sign-In (`google.com` required for owner) + Argon2id passphrase with re-entry + TOTP + 10 recovery codes + WebAuthn passkey.
- **SPIF wallet binding:**
  - Express `/investor/bind-key` fails closed with `503 WALLET_VERIFIER_UNAVAILABLE`; `normalizePublicKeyHex` requires exact 32 bytes (`SPHINXHASH-128s-robust`).
  - Worker `/api/investor/spif/verify` calls an external Go verifier and fails closed (`503`) unless `SPIF_VERIFIER_URL` and `SPIF_VERIFIER_TOKEN` are set.

## Sale Batches, Seller Pools & Unresolved Supply Mismatches

| Batch | ID | Price / SPX | Cap (SPX) | Seller Sources |
| --- | --- | ---: | ---: | --- |
| Batch 1 — Angel | `angel` | `$0.06` (`60000` micro-USD) | `200,000,000` | **Blank (`[]`) — cannot open** |
| Batch 2 — Private | `private` | `$0.24` (`240000` micro-USD) | `250,000,000` | **Blank (`[]`) — cannot open** |
| Batch 3 — Public | `public` | `$0.528` (`528000` micro-USD) | `300,000,000` | **Blank (`[]`) — cannot open** |

Unresolved mismatches (no numbers changed, no fix chosen):
- **Mismatch A (200M Genesis gap):** `main/src/data/tokenomics.ts` declares `1,240,000,000 SPX` Genesis supply, while its listed `GENESIS_ALLOCATIONS` sum to `1,040,000,000 SPX` (missing the `200,000,000 SPX` Reserve / Unsold row in `fnd/index.html`).
- **Mismatch B (100M batch-cap shortfall):** Batch caps sum to `750,000,000 SPX` (`200M + 250M + 300M`), while the 6 sellable pools total `650,000,000 SPX` (`public_ico_pool` is `200M` vs Batch 3 cap `300M`).
- **Mismatch C (conflicting round totals in `fnd/index.html`):** `fnd/index.html` shows `200,000,000 SPX` sold (`30M @ $0.06` + `70M @ $0.24` + `100M @ $0.36` = `$50.4M`), conflicting with the `750M` batch caps and `$0.528` Batch 3 price.

## Watch-Only `xpub` Settings & Worker Support

No treasury addresses or xpubs exist yet. When ready, watch-only extended public keys map to these settings (supported by `worker/ico-checkout.js` via Worker secret/var or D1 2-approval 24h timelock):

| Setting Name | Asset / Network(s) | Supported by Production Worker? |
| --- | --- | --- |
| `BTC_WATCH_ONLY_XPUB` | Bitcoin (`BTC` Native SegWit) | **Yes** (`worker/ico-checkout.js`) — not yet set |
| `ZEC_WATCH_ONLY_XPUB` | Zcash (`ZEC` Transparent) | **Yes** (`worker/ico-checkout.js`) — not yet set |
| `EVM_WATCH_ONLY_XPUB` | Ethereum (`ETH`), USDT (ERC-20, Arbitrum One, BSC BEP-20 18d, Polygon POS) | **Yes** (`worker/ico-checkout.js`) — not yet set |
| `TRON_WATCH_ONLY_XPUB` | USDT (`TRC-20`) | **Yes** (`worker/ico-checkout.js`) — not yet set |

- **Watch-only `xpub` derivation:** `scripts/verify-xpub-addresses.mjs` prints derived `m/0/0..4` addresses for BTC, ZEC, EVM, and TRON (rejecting `xprv`/`yprv`/`zprv`/`tprv`/`uprv`/`vprv`). **Real-wallet `xpub` address matching is still pending.**
- **On-chain verifiers:** Implemented in `worker/ico-checkout.js` (and `main/server/ico/depositWatcher.ts`/`btcWatcher.ts`) with HTTPS validation, `redirect: 'error'`, `AbortSignal.timeout(8000)`, and testnet overrides (`ICO_NETWORK_MODE=testnet`, requiring explicit `*_USDT_TESTNET_CONTRACT` env vars). Subrequests: `1` per quote, `2–3` per verify. HD derivation (~`14.05 ms` local Node) requires Workers Paid CPU limits. **No funded testnet deposit has been tested (zero testnet txids yet).**
- **Worked math examples (rates are examples only, not live quotes):**
  - `1 BTC` at **`$49,800` (example only):** `830000` (B1) / `207500` (B2) / `94318.18181818` (B3) SPX
  - `1 ETH` at **`$1,600` (example only):** `26666.66666666` (B1) / `6666.66666666` (B2) / `3030.30303030` (B3) SPX
  - `1 ZEC` at **`$800` (example only):** `13333.33333333` (B1) / `3333.33333333` (B2) / `1515.15151515` (B3) SPX
  - `1,000 USDT` at `$1.00` (6d EVM/TRON & 18d BSC): `16666.66666666` (B1) / `4166.66666666` (B2) / `1893.93939393` (B3) SPX

## Worker D1 Tables

`users`, `sessions`, `login_attempts`, `token_links`, `admin_bootstrap_guard`, `admin_mfa_setup_tokens`, `admin_mfa_enrollments`, `admin_mfa_challenges`, `admin_mfa_credentials`, `admin_mfa_sessions`, `admin_mfa_recovery_codes`, `admin_mfa_rate_limits`, `investor_auth_credentials`, `investor_auth_flows`, `investor_recovery_codes`, `owner_auth_flows`, `owner_passkey_challenges`, `owner_action_grants`, `owner_factor_recovery`, `investors`, `spif_link_challenges`, `sale_stages`, `investments`, `portal_config`, `audit_events`, `support_tickets`, `notifications`, `blog_posts`, `blog_admins`, `blog_audit_events`, `ico_derivation_counters`, `ico_used_deposit_addresses`, `ico_orders`, `ico_credited_outputs`, `treasury_proposals`, `recovery_holds`, `webauthn_credentials`, `webauthn_challenges`, `alert_outbox`, `ops_error_events`.

## Ops, Monitoring & Kill Switch Endpoints

- `GET /api/health` — redacted readiness check (`{ ok, configured, paymentsEnabled, killSwitchEngaged }`, returns `503` if required secrets are missing).
- `GET /api/admin/ops/status` — admin-only kill switch state, alert delivery counts, and redacted `ops_error_events` / `alert_outbox` rows (zero secrets).
- `POST /api/admin/ops/kill-switch` — admin-only emergency payment halt (checked **before** `PAYMENTS_ENABLED` on quotes, order verifications, manual payments, and approvals; always gated by a fresh, single-use action-bound Owner passkey grant).
- `POST /api/admin/ops/alerts/drain` — manually retries due `alert_outbox` items (also run every 5 minutes via Worker `scheduled()` cron).
- **Email alerts:** Uses **Resend** (`RESEND_API_KEY` Worker secret, `ALERT_FROM_EMAIL`, `ALERT_ADMIN_EMAILS`), plus optional signed webhook (`ALERT_WEBHOOK_URL`, `ALERT_WEBHOOK_SECRET`).

## Verification Commands

```sh
node --test worker/*.test.mjs shared/*.test.mjs scripts/*.test.mjs   # 64/64 PASS
npx --prefix main tsx --test main/test/public-key-hex.test.ts       # 1/1 PASS
npm run lint && npm run build                                        # PASS
npm --prefix main run test:firestore-rules                           # PASS (owner-verified locally)
```

See [`../README.md`](../README.md) for the full Go/No-Go table and [`../RELEASE_RUNBOOK.md`](../RELEASE_RUNBOOK.md) for backup, rollback, and route-audit matrices.
