# Sphinx Foundation Website & SPX ICO Platform

The public website (`https://sphinxfnd.org`) is built from [`main/`](main/) using React, TypeScript, and Vite. This repository contains two backends:

1. **Production backend — Cloudflare Worker (`worker/main.js`) + D1 (`sphinx-ico-portal`)**, configured in `wrangler.json` with **`PAYMENTS_ENABLED="false"`**. Serves `sphinxfnd.org`, `foundation.sphinxfnd.org`, `blocks.sphinxfnd.org`, `whitepaper.sphinxfnd.org`, `investor.sphinxfnd.org`, and `treasury.sphinxfnd.org`, plus the standalone `ico-portal/` frontend. Legacy `spx` and `adm` production and staging hosts redirect to their matching investor and treasury hosts while preserving path and query.
2. **Express backend (`main/server.ts`)** — development/preview server with hardened auth, durable file-backed auth + ICO storage (`SPHINX_AUTH_STORAGE=file` by default), multi-asset watch-only `xpub` checkout, and the 2-approval 24-hour treasury timelock. **Express money and login routes (`/api/auth/hardened` and `/api/ico`) are disabled in production** (`NODE_ENV=production` returns `503 EXPRESS_PORTAL_DISABLED_IN_PRODUCTION`) unless `ENABLE_EXPRESS_PORTAL_API=true` is explicitly set.

> **Pre-launch notice:** `PAYMENTS_ENABLED` is `"false"` in both production and staging Worker configs. **No treasury addresses or xpubs exist yet** — zero sample, placeholder, or test addresses are used in production. Both Worker and UI show **"Not yet available"** for any asset or network without a configured treasury and reject quotes and orders for it (`403` while `PAYMENTS_ENABLED="false"`, `503 TREASURY_NOT_CONFIGURED` when treasury is unset). All seller pools are **blank (`[]`)**, and **no batch can open** (`409 SELLER_POOLS_REQUIRED` in both Express and Worker). Claiming is disabled on both backends.

## Feature Status Matrix (Verified Against Current Code)

Every cell below was checked directly against the current repository code and test files:

| Feature | Worker (`worker/`) | Express (`main/server/`) | Live in production | Tested |
| --- | --- | --- | --- | --- |
| **Argon2id passphrase & recovery-code hashing** | **Yes in local code** (`worker/auth-crypto.js`, `@noble/hashes` Argon2id keyed with `AUTH_PEPPER` + `AUTH_PEPPER_VERSION`, legacy HMAC passphrase/recovery hashes rejected). Runtime CPU/memory on Cloudflare Workers must be verified on Linux/staging before release. | Yes (`hash-wasm` Argon2id in `main/server/crypto/hashes.ts` & `hardenedAuthStore.ts`) | Not live-verified (migrations `0009`–`0010` pending) | Yes — `worker/portal.test.mjs`, `worker/ops-readiness.test.mjs` |
| **Investor registration & login (Google + 128-bit passphrase + TOTP + 10 × 80-bit codes)** | **Yes** (`worker/investor-auth.js` + `worker/auth-crypto.js`, migration `0007`, D1 invitation-only allowlist, strict 4-step register / 3-step login state machine, Google-only, progressive D1 lockout, TOTP replay guard, legacy sessions blocked) | Yes (Express, disabled in prod) | Not live-verified | Yes — `worker/portal.test.mjs`, `worker/ops-readiness.test.mjs` |
| **Owner WebAuthn passkeys & step-up** | **Yes** (`worker/owner-auth.js`, `worker/governance.js`, migration `0010`, pure Web Crypto ES256/RS256, 2 distinct passkeys required at registration, pre-session passkey login, always-on single-use action-bound `X-Owner-Action-Grant` on state-changing `/api/admin/*` calls, `OWNER_REQUIRE_PASSKEY` removed, 24-hour Owner recovery hold, per-environment `WEBAUTHN_RP_ID`) | Yes (`/webauthn/*`, Express disabled in prod) | Not live-verified (migrations `0009`–`0010` not applied) | Yes — `worker/portal.test.mjs`, `worker/ops-readiness.test.mjs` |
| **48-hour lost-factor hold** | **Yes** (`worker/governance.js` + `worker/investor-auth.js`, D1 `recovery_holds`, owner review + 48h timer required; clears sessions/credentials/codes forcing full re-enrollment) | Yes (`LOST_FACTOR_HOLD_MS` in `hardenedAuthStore.ts`, owner review required) | Not live-verified from this container (migrations `0006`–`0007` not yet applied remotely) | Yes — `worker/portal.test.mjs` & `hardened-auth.test.ts` |
| **2-approval 24-hour treasury timelock** | **Yes** (`worker/governance.js`, D1 `treasury_proposals`, 2 distinct emails from `TREASURY_APPROVER_EMAILS` + 24h elapsed; direct `PUT /api/admin/config` wallet/contract/xpub mutation returns `409 TREASURY_TIMELOCK_REQUIRED`) | Yes (`TREASURY_TIMELOCK_MS`, direct `PUT /owner/treasury` returns `409 TREASURY_TIMELOCK_REQUIRED`) | Not live-verified from this container (migrations `0006`–`0007` not yet applied remotely) | Yes — `worker/portal.test.mjs`, `ico-security.test.ts` & `stress-hardening.test.ts` |
| **Durable restart persistence** | Yes (Cloudflare D1 SQLite, migrations `0001`–`0007`) | Yes (atomic `0600` JSON files in `SPHINX_DATA_DIR`: `auth-store.json` + `ico-ledger.json`; prod fails closed without `AUTH_KEY_ENCRYPTION_SECRET`) | Worker D1 configured in `wrangler.json` (not live-verified from this container); Express disabled in prod | Yes — real subprocess restart test in `audit-requirements.test.ts` + D1 unit tests in `worker/portal.test.mjs` |
| **BTC checkout (`Bitcoin (Native SegWit)`)** | **Yes** (`worker/ico-checkout.js`, atomic D1 counter `ico_derivation_counters`, `ico_used_deposit_addresses`, `ico_credited_outputs`, 15m quote lock, 3 confs, block-hash reorg hold, HTTPS `mempool.space`/`blockstream.info` verifier) | Yes (watch-only `xpub` derivation, BigInt math, `btcWatcher.ts`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Mocked unit & HTTP route tests (`worker/portal.test.mjs`). **No funded testnet deposit txid tested.** |
| **ETH checkout (`Ethereum (ETH)`)** | **Yes** (`worker/ico-checkout.js`, atomic D1 index, single-credit output lock, 12 confs, block-hash reorg hold, JSON-RPC verifier) | Yes (watch-only `xpub` derivation, BigInt math, `verifyEvmDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Mocked unit & HTTP route tests (`worker/portal.test.mjs`, `audit-requirements.test.ts`). **No funded testnet deposit txid tested.** |
| **ZEC checkout (`Zcash (Transparent)`)** | **Yes** (`worker/ico-checkout.js`, `t1`/`tm`, dual-source independent HTTPS verifier, gap limit `20`, 10 confs, reorg/disagreement hold) | Yes (watch-only `xpub` `t1`/`tm`, dual-source `verifyZecDepositOnChain`, gap limit `20`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; no live ZEC explorer URLs configured) | Mocked unit & dual-source disagreement tests (`worker/portal.test.mjs`, `audit-requirements.test.ts`). **No funded testnet deposit txid tested.** |
| **USDT — Ethereum (ERC-20, 6d)** | **Yes** (`worker/ico-checkout.js` watch-only `xpub` + verified contract + JSON-RPC verifier; legacy manual review also retained) | Yes (watch-only `xpub`, verified contract, `verifyEvmDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Worker route tests (`portal.test.mjs`) + Express mocked RPC. **No funded testnet deposit txid tested.** |
| **USDT — Arbitrum One (6d)** | **Yes** (`worker/ico-checkout.js`, 20 confs, verified contract, JSON-RPC verifier) | Yes (watch-only `xpub`, verified contract, `verifyEvmDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Worker route tests (`portal.test.mjs`) + Express mocked/route tests. **No funded testnet deposit txid tested.** |
| **USDT — BNB Smart Chain (BEP-20, 18d)** | **Yes** (`worker/ico-checkout.js`, **18 decimals**, 15 confs, verified contract, JSON-RPC verifier) | Yes (watch-only `xpub`, 18-decimal BigInt math, verified contract) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Worker 18d route tests (`portal.test.mjs`) + Express mocked RPC. **No funded testnet deposit txid tested.** |
| **USDT — Polygon (POS, 6d)** | **Yes** (`worker/ico-checkout.js`, 32 confs, verified contract, JSON-RPC verifier) | Yes (watch-only `xpub`, verified contract, `verifyEvmDepositOnChain`) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Worker route tests (`portal.test.mjs`) + Express config/route tests. **No funded testnet deposit txid tested.** |
| **USDT — TRON (TRC-20, 6d)** | **Yes** (`worker/ico-checkout.js`, Base58Check contract, solidified depth ≥ 19 verifier) | Yes (watch-only `xpub`, Base58Check contract, `verifyTronDepositOnChain` solidified depth ≥ 19) | No (`PAYMENTS_ENABLED="false"`; no xpub set; Express disabled in prod) | Worker route tests (`portal.test.mjs`) + Express mocked TronGrid. **No funded testnet deposit txid tested.** |
| **Investor & Owner dashboards** | Yes (`ico-portal/` via Worker `/api/portal`, `/api/investor/orders`, & `/api/admin/*`) | Yes (`main/src/components/ico/InvestorIcoDashboard.tsx` & `OwnerIcoDashboard.tsx`) | Worker/D1 routes configured in `wrangler.json` (not live-verified from this container); Express disabled in prod | Worker API tests (`portal.test.mjs`), Express API tests, TypeScript lint |
| **Public treasury diagram** | Yes (`/api/public/treasury`, zero PII, covers all 8 routes across BTC/ZEC/ETH/USDT) | Yes (`/api/ico/public/treasury` & `/api/public/treasury`, zero PII) | Worker route configured in `wrangler.json` (not live-verified from this container) | Yes — `worker/portal.test.mjs`, `ico-security.test.ts`, `stress-hardening.test.ts` |
| **Batch opening with blank seller pools** | Blocked (`409 SELLER_POOLS_REQUIRED` in `PUT /api/admin/stages` **and** `POST /api/investor/quote`) | Blocked (`409 SELLER_POOLS_REQUIRED` in `PATCH /owner/batches/:batchId`, quotes/orders, and disk reload guard) | Blocked (seller pools are `[]`) | Yes — `worker/portal.test.mjs`, `hardened-auth.test.ts`, `ico-security.test.ts`, `stress-hardening.test.ts`, `audit-requirements.test.ts` |
| **Post-mainnet SPX claiming** | Disabled (`403` on `/api/claims` & `/api/claims/*`) | Disabled by default (`mainnetLaunched: false`, `claimEnabled: false`; returns `403`) | No (disabled) | Yes — Worker route check; Express pre-mainnet `403` & simulated claim lifecycle |
| **SPHINCS+ login verification** | **Not used in login** (optional external `/api/investor/spif/verify` fails closed `503` without `SPIF_VERIFIER_URL`/`SPIF_VERIFIER_TOKEN`; Go verifier enforces `SPHINXHASH-128s-robust` 32 B key / 4,864 B sig & `investor*` domains) | **Not used in login** (`/investor/bind-key` fails closed with `503 WALLET_VERIFIER_UNAVAILABLE`; `normalizePublicKeyHex` requires exact 32 bytes) | No | Worker unconfigured fail-closed test (`portal.test.mjs`) & `main/test/public-key-hex.test.ts` |

> **Verification & staging limits:** This container has no Cloudflare credentials and no funded testnet wallets. **Zero funded testnet deposit transactions have been executed or verified yet (no BTC/ETH/ZEC/USDT testnet txids exist).** Real-wallet `xpub` address matching is **still pending** — keep `PAYMENTS_ENABLED="false"` until each watch-only `xpub` is verified against the owner's real wallet using `scripts/verify-xpub-addresses.mjs`, migration `0006` is applied to staging, and funded testnet deposits are verified on staging.

## Cloudflare Workers Runtime Limits Check

| Metric | Measured / Designed | Workers Free Limit | Workers Paid Limit | Status |
| --- | --- | --- | --- | --- |
| **Bundle upload size (gzip)** | `928.22 KiB` raw / **`200.83 KiB` gzip** (prod & staging) | `3 MiB` gzip | `10 MiB` gzip | Pass |
| **HD `xpub` derivation CPU** | `~14.05 ms` (local Node, `@scure/bip32` + `@noble/curves`) | `10 ms` CPU | `30 s` CPU | **Requires Workers Paid** (may exceed Free 10 ms CPU) |
| **Subrequests per quote** | `1` (live USD price feed) | `50` | `1,000` | Pass |
| **Subrequests per verify** | `2` (BTC, TRON, ZEC dual-source) or `3` (EVM JSON-RPC) | `50` | `1,000` | Pass |
| **Outbound HTTP timeout** | `8 s` (`AbortSignal.timeout(8_000)`), `redirect: 'error'`, public HTTPS only | `50 s` wall (idle ok) | `50 s` wall | Pass |
| **Argon2id (`m=19456, t=2, p=1`)** | `~145.54 ms` + `19 MiB` RAM + dynamic WASM | `10 ms` CPU, no dynamic WASM | `128 MB` isolate RAM, no dynamic WASM | **Cannot run reliably on Workers** (stays Express-only / Firebase Auth on Workers) |

## Project Layout

- `main/` — Primary public website, React routes, Firebase client authentication, Investor & Owner ICO dashboards (`main/src/components/ico/`), public treasury panel (`LiveTreasuryDiagram.tsx`), and read-only legacy Firestore rules (`main/firestore.rules`).
- `main/server/` — Express backend (`main/server.ts`, disabled in production unless `ENABLE_EXPRESS_PORTAL_API=true`) with durable file-backed auth + ICO stores, Argon2id/TOTP/WebAuthn auth, 48-hour lost-factor recovery holds, multi-asset watch-only `xpub` checkout, and 2-approval 24-hour treasury timelock.
- `ico-portal/` — Standalone React portal served on `investor.sphinxfnd.org` and `treasury.sphinxfnd.org` through the Cloudflare Worker.
- `worker/` — Production Cloudflare Worker serving `/api/*`, host-based routing, Firebase ID token verification (`firebase-auth.js`), investor MFA state machine (`investor-auth.js`, `auth-crypto.js`), admin TOTP/80-bit recovery codes (`admin-mfa.js`), operational monitoring/alerts/kill-switch/fail-closed startup checks (`ops.js`), D1-backed portal auth/data (`portal-data.js`), watch-only multi-asset checkout (`ico-checkout.js`), governance timelock/recovery holds/WebAuthn passkeys (`governance.js`), public read-only blog API (`blog-data.js`), and static bundles.
- `migrations/` — Cloudflare D1 SQLite migrations (`0001_portal_auth.sql` through `0010_owner_passkeys_and_stepup.sql`).
- `scripts/` — Build, integrity, migration, MFA bootstrap, and read-only `xpub` verification helper (`scripts/verify-xpub-addresses.mjs`).
- `shared/` — Shared HTML sanitization helpers.
- `blocks/`, `fnd/`, `wp/` — Static explorer, foundation, and whitepaper sub-sites.

## SPX Sale Batches & Seller Pools

Default batches begin in `Draft` (Express) / disabled (Worker D1 seed). Only one batch may be `Open` at a time, and price is locked as soon as a batch opens. **All seller pools are blank (`[]`), and no batch or quote can open until approved seller allocations matching the batch cap are configured** (`409 SELLER_POOLS_REQUIRED`).

| Batch | ID | Price / SPX | Cap (SPX) | Full-Sellout Raise | Seller Pool Breakdown |
| --- | --- | ---: | ---: | ---: | --- |
| Batch 1 — Angel | `angel` | `$0.06` (`60000` micro-USD) | `200,000,000` | `$12,000,000` | **Blank (`[]`) — batch cannot open** |
| Batch 2 — Private | `private` | `$0.24` (`240000` micro-USD) | `250,000,000` | `$60,000,000` | **Blank (`[]`) — batch cannot open** |
| Batch 3 — Public | `public` | `$0.528` (`528000` micro-USD) | `300,000,000` | `$158,400,000` | **Blank (`[]`) — batch cannot open** |
| **Total** | — | — | **`750,000,000`** | **`$230,400,000`** | SPHINX Foundation Reserve (`300M`) excluded from sales |

### Unresolved Supply Mismatches (No Numbers Changed)

The following mismatches exist in the current repository files and remain **unresolved** pending written owner approval. No fix has been chosen or applied:

- **Mismatch A (200M Genesis total gap):** `main/src/data/tokenomics.ts` declares `genesisSupplyFormatted: '1,240,000,000 SPX'`, but its listed `GENESIS_ALLOCATIONS` entries sum to **`1,040,000,000 SPX`** (`300M + 200M + 200M + 95M + 90M + 90M + 35M + 30M`). By contrast, `fnd/index.html` lists an extra **`200,000,000 SPX`** `Reserve / Unsold` row, bringing its total to `1,240,000,000 SPX`.
- **Mismatch B (100M batch-cap vs sellable-pool shortfall):** The 3 batch caps in `main/src/data/tokenomics.ts`, `main/server/ico/icoStore.ts`, and `migrations/0001_portal_auth.sql` sum to **`750,000,000 SPX`** (`200M + 250M + 300M`), while the 6 sellable pools in `SELLER_POOL_CATALOG` / `SELLER_GENESIS_SPX` sum to **`650,000,000 SPX`** (`30M + 95M + 200M + 90M + 35M + 200M`). In addition, `public_ico_pool` is `200,000,000 SPX` while Batch 3's cap is `300,000,000 SPX`.
- **Mismatch C (conflicting round totals in `fnd/index.html`):** `fnd/index.html` states `200,000,000 SPX` sold in rounds (`Angel 30M @ $0.06` + `Private 70M @ $0.24` + `Public 100M @ $0.36` = `$50.4M`), which conflicts with the 3-batch caps (`750M`) and Batch 3 price (`$0.528`).

## Accepted Assets, Networks, Contracts, Decimals & Confirmations

Configured in both `worker/ico-checkout.js` (production Worker + D1) and `main/server/ico/assetConfig.ts` (Express, disabled in prod).

| Asset | Network | Decimals | Verified Mainnet Contract | Address Format (`xpub`) | Min Confs | Reorg & Source Rule |
| --- | --- | ---: | --- | --- | ---: | --- |
| **BTC** | `Bitcoin (Native SegWit)` | `8` | Native BTC (`null`) | `bc1q...` / `tb1q...` | `3` | Hold/revoke below `3` confs or block hash change. |
| **ZEC** | `Zcash (Transparent)` | `8` | Native ZEC (`null`) | `t1...` / `tm...` (publicly visible) | `10` | Hold/revoke below `10` confs or source disagreement; requires **2 independent HTTPS sources** (`ZEC_EXPLORER_PRIMARY_URL` + `ZEC_EXPLORER_SECONDARY_URL`). Gap limit: `20`. |
| **ETH** | `Ethereum (ETH)` | `18` | Native ETH (`null`) | `0x...` | `12` | Hold/revoke below `12` confs or block hash change. |
| **USDT** | `Ethereum (ERC-20)` | `6` | `0xdAC17F958D2ee523a2206206994597C13D831ec7` | `0x...` | `12` | Hold/revoke below `12` confs or block hash change. |
| **USDT** | `Arbitrum One` | `6` | `0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9` | `0x...` | `20` | Hold/revoke below `20` confs or block hash change. |
| **USDT** | `BNB Smart Chain (BEP-20)` | **`18`** | `0x55d398326f99059fF775485246999027B3197955` | `0x...` | `15` | **18 decimals** (Binance-Peg BSC USDT). Hold/revoke below `15` confs or block hash change. |
| **USDT** | `Polygon (POS)` | `6` | `0xc2132D05D31c914a87C6611C10748AEb04B58e8F` | `0x...` | `32` | Hold/revoke below `32` confs or block hash change. |
| **USDT** | `TRON (TRC-20)` | `6` | `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t` | `T...` | `19` | Hold/revoke below `19` solidified confs (case-sensitive Base58Check contract). |

> **No treasury addresses or xpubs exist yet:** Zero sample, placeholder, or test addresses are configured in production. Unconfigured assets and networks display **"Not yet available"** and reject quotes and orders (`403` when `PAYMENTS_ENABLED="false"`, `503 TREASURY_NOT_CONFIGURED` when treasury/xpub is missing).

### Watch-Only `xpub` Settings & Production Worker Support

| Setting Name | Asset / Network(s) | Where Configured | Supported by Production Worker (`worker/`)? |
| --- | --- | --- | --- |
| `BTC_WATCH_ONLY_XPUB` | Bitcoin (`BTC` Native SegWit) | Worker secret/var or D1 `btcWatchXpub` via 2-approval 24h timelock | **Yes** (`worker/ico-checkout.js`, `m/0/{index}` P2WPKH) — not yet set |
| `ZEC_WATCH_ONLY_XPUB` | Zcash (`ZEC` Transparent) | Worker secret/var or D1 `zecWatchXpub` via 2-approval 24h timelock | **Yes** (`worker/ico-checkout.js`, `m/0/{index}` `t1`/`tm`) — not yet set |
| `EVM_WATCH_ONLY_XPUB` | Ethereum (`ETH`), USDT (ERC-20, Arbitrum One, BSC BEP-20 18d, Polygon POS) | Worker secret/var or D1 `evmWatchXpub` via 2-approval 24h timelock | **Yes** (`worker/ico-checkout.js`, `m/0/{index}` `0x...`) — not yet set |
| `TRON_WATCH_ONLY_XPUB` | USDT (`TRC-20`) | Worker secret/var or D1 `tronWatchXpub` via 2-approval 24h timelock | **Yes** (`worker/ico-checkout.js`, `m/0/{index}` `T...`) — not yet set |

> **Real-wallet `xpub` verification pending:** Run `node scripts/verify-xpub-addresses.mjs --btc <xpub> --zec <xpub> --evm <xpub> --tron <xpub> --count 5` locally with watch-only extended public keys (never private keys) and confirm derived `m/0/0..4` addresses match your real wallet before enabling payments.

## Purchase Calculation Math (8-Decimal BigInt)

- Formula (rounded down to `10^8` SPX units): `spxUnits = floor(amountUnits * rateUsdMicro * 10^8 / (10^assetDecimals * priceUsdMicro))`.
- `priceUsdMicro` is `60000n` (Batch 1), `240000n` (Batch 2), or `528000n` (Batch 3).
- Stale/unhealthy price feeds older than 5 minutes (`MAX_PRICE_FEED_AGE_MS`) fail closed with `503 PRICE_FEED_STALE`.

> **Examples only:** The **BTC = $49,800**, **ETH = $1,600**, and **ZEC = $800** rates below are **examples only**, not live quotes or guaranteed sale rates.

| Scenario | Batch 1 (`$0.06`) | Batch 2 (`$0.24`) | Batch 3 (`$0.528`) |
| --- | ---: | ---: | ---: |
| **1 BTC at $49,800 (example only)** | `830000` SPX | `207500` SPX | `94318.18181818` SPX |
| **1 ETH at $1,600 (example only)** | `26666.66666666` SPX | `6666.66666666` SPX | `3030.30303030` SPX |
| **1 ZEC at $800 (example only)** | `13333.33333333` SPX | `3333.33333333` SPX | `1515.15151515` SPX |
| **1,000 USDT at $1.00 (6d EVM/TRON & 18d BSC)** | `16666.66666666` SPX | `4166.66666666` SPX | `1893.93939393` SPX |

## Registration & Login Flow (Worker vs. Express)

Every step below was verified directly against the current code and tests (`worker/portal.test.mjs`):

| Step | Worker (`worker/` + `ico-portal/`) | Express (`main/server/` + `main/src/`, disabled in prod) |
| --- | --- | --- |
| **Google sign-in** | **Enforced everywhere.** Both `investor.sphinxfnd.org` and `treasury.sphinxfnd.org` accept **`google.com` only** (`worker/main.js`). Firebase `password` tokens are rejected (`401`). | Enforced (`google.com`) for owner (`owner@example.test`); regular users accept any verified Firebase ID token. |
| **128-bit passphrase generation** | **Yes** (`POST /api/auth/investor/register/start`, `@scure/bip39` `generateMnemonic(..., 128)` → 128 CSPRNG bits via `crypto.getRandomValues` + 4-bit checksum = 12 words; shown once, never stored plaintext). | Yes (`POST /api/auth/register/passphrase`, `@scure/bip39` 128 bits). |
| **Passphrase `.txt` download** | Server requires `downloaded: true` acknowledgment flag (UI enforces `.txt` download via `InvestorAuthWizard.tsx`; browsers cannot cryptographically prove disk writes). | Client-side UI gate only (`HardenedAuthFlow.tsx`). |
| **Passphrase re-entry** | **Yes**, server-enforced in `POST /api/auth/investor/register/passphrase/verify` and `POST /api/auth/owner/register/passphrase/verify` (constant-time Argon2id keyed with `AUTH_PEPPER`, max 5 retries) before issuing TOTP secret. | Yes, server-enforced in `POST /api/auth/register/totp-init` (Argon2id match, max 5 retries). |
| **Google Authenticator (TOTP)** | **Yes, for both investors and admins.** Reuses shared `admin-mfa.js` Web Crypto helpers (160-bit CSPRNG Base32 secret, AES-256-GCM wrapped with `MFA_ENCRYPTION_KEY`, replay-protected via `last_totp_counter` / `last_counter`). | Yes, enforced for all enrolled users. |
| **Recovery codes (10 single-use)** | **Yes, for both investors and admins.** Fixed 16 chars (`XXXX-XXXX-XXXX-XXXX`) from unbiased 32-char alphabet (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, `256 % 32 === 0` = exact **`80.00 bits`**). No case-folding or character stripping that drops entropy. **Replaces TOTP only** (never Google or passphrase). Old unpeppered admin codes are revoked by migration `0007` without locking out the owner (TOTP remains active + owner can regenerate fresh 80-bit codes via `POST /api/auth/admin/mfa/recovery-codes/regenerate`). | Yes, for all enrolled users (`XXXX-XXXX-XXXX`, 32-char unbiased alphabet, `60.00 bits` exact). |
| **Recovery codes `.txt` download** | Server requires `downloaded: true` and `confirmed: true` in `POST /api/auth/investor/register/complete` (UI gates `.txt` download; browsers cannot cryptographically prove disk writes). | Client-side UI gate only (`HardenedAuthFlow.tsx`). |
| **Session gating & legacy cutoff** | **No investor session until all steps pass.** Every investor route checks `sessions.auth_level = 'google_passphrase_mfa'` **and** an enrolled `investor_auth_credentials` row. Migration `0007` deletes all legacy sessions. | Enforced inside Express auth middleware (disabled in prod). |
| **Progressive lockout & 48h hold** | D1 progressive lockout (`<5`: 0s, `5`: 60s, `6–7`: 300s, `8–9`: 900s, `10+`: 3600s) + 48-hour lost-factor recovery hold requiring owner approval (clears sessions/credentials/codes forcing full 4-step re-enrollment). | Enforced inside Express auth store (disabled in prod). |

### CSPRNG, Recovery Code Entropy & Peppering

- **Secure random generator:** **Yes** — passphrases (`@scure/bip39` → `@noble/hashes` → `crypto.getRandomValues`), Worker 80-bit recovery codes (`crypto.getRandomValues` with exact mod-32 unbiased alphabet), and TOTP secrets (20 random bytes) all use CSPRNGs.
- **Entropy per recovery code:**
  - **Worker (`worker/auth-crypto.js`, investors & admins):** **80.00 bits exact** (16 characters × 5 bits from 32-char unbiased alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
  - **Express (`main/server/auth/hardenedAuthStore.ts`):** **60.00 bits exact** (12 chars × 5 bits from 32-char unbiased alphabet).
- **Server-side pepper:** **Yes on Worker** — passphrases and recovery codes use **Argon2id keyed with a Worker secret** (`AUTH_PEPPER`, ≥32 chars, **not** stored in D1 or `wrangler.json` `vars`), per-secret 16-byte random salt, and pepper version (`AUTH_PEPPER_VERSION`, plus optional `AUTH_PEPPER_PREVIOUS` / `AUTH_PEPPER_PREVIOUS_VERSION` for rotation with automatic passphrase rehash). Legacy HMAC passphrase/recovery hashes are rejected. Sessions, CSRF tokens, and setup tokens use random 256-bit tokens hashed with `SHA-256`. Express uses salted Argon2id (no pepper).

## Authentication & SPHINCS+ Clarification

### Current release gate (2026-12-28)

- Staging uses separate Worker (`website-staging`), Firebase project (`sphinx-fnd-staging`), Turnstile site key (`0x4AAAAAAHE7smpoyvUkBLob`), `WEBAUTHN_RP_ID` (`treasury-staging.sphinxfnd.org`), and D1 database ID (`sphinx-ico-portal-staging`), with `PORTAL_AUTH_ENABLED="true"` and `PAYMENTS_ENABLED="false"`; tests reject project-ID and `WEBAUTHN_RP_ID` reuse. A staging-only Google identity check page (`/identity-bootstrap`) is exposed only while `PORTAL_AUTH_ENABLED` is not `"true"`.
- Staging migrations `0001`–`0010` are applied, and staging Owner registration (passphrase, TOTP, recovery codes, two distinct passkeys), passkey login, and Admin Console have been exercised live. Verify remote production migrations `0009`–`0010` before any production release.
- Treasury has no Cloudflare Access or other network-level gate. Owner access is enforced at the application layer with `OWNER_FIREBASE_UIDS`, Turnstile (`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`), 128-bit passphrase, TOTP, two distinct passkeys at registration, passkey login before session creation, single-use action-bound passkey grants (`X-Owner-Action-Grant`) for every state-changing `/api/admin/*` call, and a 24-hour Owner lost-factor recovery hold.
- Both production and staging set `workers_dev: false` and `preview_urls: false`, and `worker/main.js` blocks `*.workers.dev` hosts (`404` on `/api/*`, `308` redirect to `https://sphinxfnd.org` on pages). `compatibility_flags` includes `["nodejs_compat", "fetch_redirect_error"]` so `fetch(..., { redirect: 'error' })` works on Workers.
- Staging Firestore is reported to have `main/firestore.rules` deployed successfully to `sphinx-fnd-staging`. Production rules were not deployed.
- GitHub Actions CI (`ci.yml`), security (`security.yml`: SHA-256-pinned MIT `gitleaks` CLI `v8.30.1`, CodeQL, `npm audit`, `dependency-review-action`), and Dependabot configs are committed on `staging-owner-passkeys` / PR. Note: `dependency-review-action` requires GitHub Dependency graph to be enabled in repository settings.

- **Login does NOT perform SPHINCS+ verification.**
  - **Worker (`worker/`):** Google Sign-In only (`google.com`) + D1 invitation allowlist (investors) or `OWNER_FIREBASE_UIDS` exact match (Owner) + 128-bit passphrase + Google Authenticator TOTP (single-use 80-bit recovery code replaces TOTP only) + Argon2id hashes keyed with `AUTH_PEPPER` + Turnstile + progressive D1 lockout + 48-hour investor hold / 24-hour Owner hold + two Owner passkeys & mandatory action-bound step-up assertions.
  - **Express (`main/server/auth/`):** Disabled in production. Uses Firebase Sign-In (`google.com` required for owner) + Argon2id 128-bit passphrase with re-entry + TOTP + 10 recovery codes + WebAuthn passkey.
- **SPIF key binding:** Worker `/api/investor/spif/verify` delegates to the external Go verifier (`protocol/src/usi/spif-proof-verifier`, enforcing `SPHINXHASH-128s-robust` 32 B key / 4,864 B sig & `investor*` domains) and fails closed (`503`) unless `SPIF_VERIFIER_URL` and `SPIF_VERIFIER_TOKEN` are configured. Express `/investor/bind-key` fails closed with `503 WALLET_VERIFIER_UNAVAILABLE`, and `normalizePublicKeyHex` requires exact 32 bytes.

## Environment Variable Names Only

> **Never commit secret values.** Only variable names are listed below.

- **Cloudflare Worker (`worker/`):** Environment names include `APP_ENV`, `PORTAL_AUTH_ENABLED`, Firebase project/client configuration, the Owner UID allowlist, `MFA_ENCRYPTION_KEY`, `AUTH_PEPPER`, alert settings, payment controls, portal host settings, verifier settings, and bindings `DB` (D1) and `ASSETS`. Values for secret bindings must stay in Cloudflare.
- **Express server (`main/server/`):** Disabled in production unless `ENABLE_EXPRESS_PORTAL_API=true`. Uses the same verifier/xpub variable names plus `NODE_ENV`, `APP_URL`, `ALLOWED_ORIGIN`, `COOKIE_SAMESITE`, `OWNER_EMAIL`, `AUTH_KEY_ENCRYPTION_SECRET`, `SPHINX_AUTH_STORAGE`, `SPHINX_DATA_DIR`, `SPHINX_ICO_PERSIST`.
- **Frontend Vite builds:** `VITE_FIREBASE_APPCHECK_SITE_KEY`, `VITE_GA_MEASUREMENT_ID`, `VITE_SPHINX_RPC_URL`, `VITE_SPHINX_EXPLORER_API_URL`, `DISABLE_HMR`.

## Go / No-Go Production Readiness Table

| Area | Status | Evidence / Blocker |
| --- | --- | --- |
| Recovery-hold & ops alerts with retry + redacted failure logs | **Done** | Implemented in `worker/ops.js`, `worker/governance.js`, `worker/investor-auth.js`, `worker/portal-data.js`, and `scheduled()` cron (`*/5 * * * *`); tested in `worker/ops-readiness.test.mjs` (Resend 500 → backoff → 200 retry, unconfigured provider, exhausted retries, key redaction). Live delivery awaits `RESEND_API_KEY` + `ALERT_FROM_EMAIL`. |
| Worker route security audit (auth, authz, CSRF, validation, rate limits, IDOR) | **Done** | Removed unused `/api/admin/blog*` CMS authoring endpoints (`404`, `403` cross-origin), split Firebase verification into `worker/firebase-auth.js`, added `Sec-Fetch-Site: cross-site` rejection, added D1 rate limits on auth/quote/verify/payment/profile/support/recovery/passkey, redacted all audit logs, verified IDOR `403` in `worker/ops-readiness.test.mjs`. |
| Migrations `0001`–`0008` on empty DB & legacy `0001`–`0006` upgrade | **Done** | Verified with `PRAGMA foreign_keys = ON` in `worker/ops-readiness.test.mjs` (caught and fixed FK bug on `portal_config.updated_by`). Note: Wrangler `workerd` hit `SIGILL` on this container CPU; run `wrangler d1 migrations apply --remote` in staging. |
| End-to-end local D1 suite (register, login, recovery, owner controls, kill switch, quote, verify, reorg, dashboard) | **Done** | `node --test worker/*.test.mjs shared/*.test.mjs scripts/*.test.mjs` → **64/64 PASS** (after removing obsolete blog-admin CMS tests; `main/test/public-key-hex.test.ts` **1/1 PASS**). |
| Error monitoring, redacted audit logs, payment kill switch & stale-price / verifier-failure alerts | **Done** | `ops_error_events`, `redactSensitiveText`, D1 `payment_kill_switch` checked before `PAYMENTS_ENABLED`, `GET /api/admin/ops/status`, `POST /api/admin/ops/kill-switch`, `POST /api/admin/ops/alerts/drain` — tested in `worker/ops-readiness.test.mjs`. |
| Fail-closed startup checks for missing/weak secrets | **Done** | `validateWorkerConfig` blocks protected routes (`503 CONFIG_MISSING`) and `GET /api/health` (`503`) without leaking secret values — tested in `worker/ops-readiness.test.mjs` & `worker/portal.test.mjs`. |
| Dependency vulnerability remediation (`bun audit`) | **Done** | Upgraded `wrangler` (`4.173.1` → `4.177.0`) and `firebase-tools` (`14.19.0` → `16.0.1`). Advisories dropped from **37 (1 critical, 23 high, 13 moderate)** to **3 moderate (0 critical, 0 high — dev-only `glob`/`minimatch` inside `firebase-tools`/`eslint`)**. |
| Live email provider credentials (`RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `ALERT_ADMIN_EMAILS`) | **Blocked by owner** | Create/verify a Resend domain & set Worker secrets (`wrangler secret put RESEND_API_KEY`). |
| Brand-new `AUTH_PEPPER` secret (discarding the value accidentally pasted in chat) | **Blocked by owner** | Pipe a freshly generated 64-byte random secret directly into `wrangler secret put AUTH_PEPPER` with `AUTH_PEPPER_VERSION=1`. |
| Watch-only `xpub` keys + real-wallet address match + seller pools + supply mismatches A/B/C | **Blocked by owner** | No treasury addresses/xpubs exist yet; seller pools remain `[]`; supply mismatches A/B/C await written approval. |
| Remote staging deploy, `wrangler d1 migrations apply --remote`, & funded testnet deposits (BTC/ETH/ZEC/USDT) | **Needs staging** | No Cloudflare credentials or funded testnet wallets in this container; **zero funded testnet txids verified yet**. |
| Firestore rules emulator tests | **Needs staging** | `java` is not installed in this container (`npm --prefix main run test:firestore-rules`). |

## Recorded Test Results (This Session)

| Suite | Command | Result |
| --- | --- | --- |
| Worker, shared & script tests | `node --test worker/*.test.mjs shared/*.test.mjs scripts/*.test.mjs` | **64/64 PASS** (after removing obsolete blog-admin CMS tests) |
| Wrangler dry-run / staging deploy | `npx wrangler deploy --env staging` | **PASS** (staging deployed live; `PAYMENTS_ENABLED="false"`) |
| TypeScript lint | `npm run lint` | **PASS** (`tsc --noEmit` clean in `main` and `ico-portal`) |
| Gitleaks Git history scan | `gitleaks git --redact --no-banner --gitleaks-ignore-path .gitleaksignore .` | **PASS** (0 leaks) |
| Firestore rules emulator tests | `npm --prefix main run test:firestore-rules` | **PASS** (owner-verified in local Terminal) |
| Staging deploy & funded testnet deposits (BTC/ETH/ZEC/USDT) | — | **Not run** (no Cloudflare credentials or funded testnet wallets in this container; **zero testnet txids yet**) |
| Real-wallet `xpub` verification | `node scripts/verify-xpub-addresses.mjs ...` | **Pending owner's watch-only xpubs & wallet addresses** |

## Related Documentation

- [`ico-portal/README.md`](ico-portal/README.md) — portal flows, feature matrix, and Worker D1 tables.
- [`SECURITY.md`](SECURITY.md) — threat model, secret storage, and incident response.
- [`RELEASE_RUNBOOK.md`](RELEASE_RUNBOOK.md) — staging gates, D1 backups, and deployment steps.
- [`main/security_spec.md`](main/security_spec.md) — superseded legacy Firestore blog note.
