# Website, ICO Portal, and Blog Release Runbook

> **Production backend:** **Cloudflare Worker (`worker/main.js`) + D1 (`sphinx-ico-portal`)**, configured in `wrangler.json` with **`PAYMENTS_ENABLED="false"`**.
>
> **Express server (`main/server.ts`):** Money and login routes (`/api/auth/hardened` and `/api/ico`) are **disabled in production** (`503 EXPRESS_PORTAL_DISABLED_IN_PRODUCTION`) unless `ENABLE_EXPRESS_PORTAL_API=true` is explicitly set.
>
> **This document does not execute any release command.** Commands marked **PRODUCTION WRITE** modify live infrastructure or data.

## Feature Status Matrix (Pre-Release Reference)

| Feature | Worker (`worker/`) | Express (`main/server/`) | Live in production | Tested |
| --- | --- | --- | --- | --- |
| **Argon2id passphrase & recovery codes** | **No — cannot reliably run on Workers** (`19 MiB` RAM / `~145 ms` exceeds Free `10 ms` CPU cap; dynamic WASM blocked). Uses salted `HMAC-SHA-256` with Worker secret `AUTH_PEPPER` + `AUTH_PEPPER_VERSION`. | Yes (`hash-wasm` Argon2id) | No (Express disabled in prod) | Yes (`worker/portal.test.mjs`, `hardened-auth.test.ts`, `stress-hardening.test.ts`) |
| **Investor registration & login (Google + 128-bit passphrase + TOTP + 10 × 80-bit codes)** | **Yes** (`worker/investor-auth.js`, `worker/auth-crypto.js`, migration `0007`, progressive D1 lockout, legacy sessions blocked) | Yes (Express, disabled in prod) | Not live-verified (migration `0007` + `AUTH_PEPPER` pending remotely) | Yes (`worker/portal.test.mjs`, 56/56 PASS) |
| **WebAuthn passkeys** | **Yes** (`worker/governance.js`, pure Web Crypto ES256/RS256, `OWNER_REQUIRE_PASSKEY`) | Yes (`/webauthn/*`, `OWNER_REQUIRE_PASSKEY` default on) | Not live-verified (migrations `0006`–`0007` pending remotely) | **Yes** (ES256 ceremony + enforcement in `worker/portal.test.mjs`) |
| **48-hour lost-factor hold** | **Yes** (`worker/governance.js` + `worker/investor-auth.js`, D1 `recovery_holds`, owner review) | Yes (`LOST_FACTOR_HOLD_MS`, owner review) | Not live-verified (migrations `0006`–`0007` pending remotely) | Yes (`worker/portal.test.mjs`, `hardened-auth.test.ts`) |
| **2-approval 24-hour treasury timelock** | **Yes** (`worker/governance.js`, D1 `treasury_proposals`; direct `PUT /api/admin/config` returns `409 TREASURY_TIMELOCK_REQUIRED`) | Yes (`TREASURY_TIMELOCK_MS`; direct `PUT` returns `409`) | Not live-verified (migrations `0006`–`0007` pending remotely) | Yes (`worker/portal.test.mjs`, `ico-security.test.ts`, `stress-hardening.test.ts`) |
| **BTC / ETH / ZEC / USDT checkout & verifiers** | **Yes** (`worker/ico-checkout.js`, atomic D1 counters, single-credit output ledger, 15m lock, reorg holds, HTTPS-only verifiers) | Watch-only `xpub` + HTTPS-only verifiers (`btcWatcher.ts`, `depositWatcher.ts`) | No (`PAYMENTS_ENABLED="false"`; no xpubs set; Express disabled) | Mocked unit & route tests (`worker/portal.test.mjs`). **No funded testnet deposit txid tested.** |
| **Dashboards (`ico-portal/`, `main/`)** | Yes | Yes | Worker routes configured (not live-verified from this container); Express disabled in prod | Worker & Express tests + TypeScript lint |
| **Blank seller pool guard** | Yes (`409 SELLER_POOLS_REQUIRED` on stage activation & quotes) | Yes (`409 SELLER_POOLS_REQUIRED` + disk reload guard) | Yes (all pools `[]`) | Yes |
| **SPX claiming** | Disabled (`403`) | Disabled by default (`mainnetLaunched: false`, `claimEnabled: false`) | No | Yes |
| **SPHINCS+ login verification** | **Not in login** (optional external `/api/investor/spif/verify` fails closed `503`) | **Not in login** (`/investor/bind-key` returns `sphincsProofStatus: 'planned_not_live'`) | No | Worker unconfigured `503` test |

## Blocking Pre-Launch Gates (Do Not Flip `PAYMENTS_ENABLED` Until Cleared)

1. **Payment gate:** Keep `PAYMENTS_ENABLED="false"` in `wrangler.json` (production & staging).
2. **Workers plan & runtime limits:** HD `xpub` derivation (~`14.05 ms` local Node) requires **Workers Paid** (`30 s` CPU vs Free `10 ms`). Bundle size (`928.22 KiB` / `200.83 KiB` gzip) and subrequests (`1` per quote, `2–3` per verify) fit within limits. Argon2id cannot reliably run on Workers.
3. **Apply D1 migrations `0006_worker_checkout_governance.sql`, `0007_investor_mfa_and_peppered_codes.sql`, and `0008_ops_alerts_and_kill_switch.sql`** to staging first (`npx wrangler d1 migrations apply sphinx-ico-portal-staging --env staging --remote`). Set a **fresh** `AUTH_PEPPER` (`≥32` random chars — discard any value pasted into chat) as a Worker secret (`npx wrangler secret put AUTH_PEPPER [--env staging]`) and `AUTH_PEPPER_VERSION=1`. Set email alert secrets for **Resend** (`RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `ALERT_ADMIN_EMAILS`). Never store secret values in D1 or `wrangler.json`.
4. **Seller pools blank:** All seller pools are `[]` and **no batch or quote can open** (`409 SELLER_POOLS_REQUIRED`). Do not populate seller pools without written owner approval.
5. **Unresolved supply mismatches (do not edit tokenomics without written approval):**
   - **Mismatch A:** `main/src/data/tokenomics.ts` declares `1,240,000,000 SPX` Genesis supply, while its listed pools sum to `1,040,000,000 SPX` (missing the `200,000,000 SPX` Reserve / Unsold row in `fnd/index.html`).
   - **Mismatch B:** Batch caps (`200M + 250M + 300M`) total `750,000,000 SPX`, while the 6 sellable pools total `650,000,000 SPX` (`public_ico_pool` is `200M` vs Batch 3 cap `300M`).
   - **Mismatch C:** `fnd/index.html` shows `200,000,000 SPX` sold (`30M @ $0.06`, `70M @ $0.24`, `100M @ $0.36` = `$50.4M`), conflicting with `750M` batch caps and `$0.528` Batch 3 price.
6. **No treasury addresses or xpubs exist yet:** Worker and UI display **"Not yet available"** and reject quotes/orders (`403` while `PAYMENTS_ENABLED="false"`, `503 TREASURY_NOT_CONFIGURED` when treasury/xpub is unset). Supported Worker `xpub` settings (none configured yet):
   - `BTC_WATCH_ONLY_XPUB` → Bitcoin (`BTC` Native SegWit) — Worker: **Yes**
   - `ZEC_WATCH_ONLY_XPUB` → Zcash (`ZEC` Transparent) — Worker: **Yes**
   - `EVM_WATCH_ONLY_XPUB` → Ethereum (`ETH`) + USDT (ERC-20, Arbitrum One, BSC BEP-20 18d, Polygon POS) — Worker: **Yes**
   - `TRON_WATCH_ONLY_XPUB` → USDT (`TRC-20`) — Worker: **Yes**
   - Once real watch-only xpubs exist, run `node scripts/verify-xpub-addresses.mjs --btc <xpub> --zec <xpub> --evm <xpub> --tron <xpub> --count 5` locally and confirm derived `m/0/0..4` addresses match the owner's real wallets.
7. **Staging deploy & funded testnet verification pending:** This container has no Cloudflare credentials or funded testnet wallets. **Zero funded testnet deposit txids exist yet** for BTC, ETH, ZEC, or USDT. Deploy to staging, set `ICO_NETWORK_MODE=testnet`, explicit `*_USDT_TESTNET_CONTRACT` vars, and two independent `ZEC_EXPLORER_*_URL` hosts, then test funded testnet deposits and record txids before launch.
8. **Example rates notice:** Any reference to `BTC = $49,800`, `ETH = $1,600`, or `ZEC = $800` in docs/tests is an **example only**, never a live quote.
9. **SPHINCS+ notice:** SPHINCS+ is **not** part of the login flow on either backend.
10. **Worker investor/admin auth (proved in `worker/portal.test.mjs`):** `investor.sphinxfnd.org`, `treasury.sphinxfnd.org`, and retained Worker blog-admin APIs enforce Google Sign-In (`google.com`) only (`password` tokens rejected `401`). Investors complete a strict 4-step registration (Google → 128-bit passphrase + `.txt` ack + re-entry → TOTP → 10 × 80-bit recovery codes + `.txt` ack) and 3-step login (Google → passphrase → TOTP; recovery code replaces TOTP only). Legacy sessions are deleted and unpeppered admin recovery codes are revoked by migration `0007` without locking out the owner (TOTP stays active; regenerate fresh 80-bit codes in **Admin Settings**). Passphrases and recovery codes use salted `HMAC-SHA-256` with Worker secret `AUTH_PEPPER` + `AUTH_PEPPER_VERSION` (rotatable via `AUTH_PEPPER_PREVIOUS` / `AUTH_PEPPER_PREVIOUS_VERSION`).

## Local Verification (This Session)

```sh
node --test worker/*.test.mjs shared/*.test.mjs scripts/*.test.mjs   # 61/61 PASS
bun audit                                                            # 0 critical, 0 high, 3 moderate (dev-only)
npm --prefix main run test:firestore-rules                             # Not run (Java not installed)
```

## Environment Variable Names Only (Never Secret Values)

- **Worker (`worker/`):** `APP_ENV`, `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `BOOTSTRAP_ADMIN_EMAIL`, `BLOG_REQUIRE_MFA`, `MFA_ENCRYPTION_KEY`, `AUTH_PEPPER` *(Worker secret)*, `AUTH_PEPPER_VERSION`, `AUTH_PEPPER_PREVIOUS` *(Worker secret, rotation only)*, `AUTH_PEPPER_PREVIOUS_VERSION`, `RESEND_API_KEY` *(Worker secret — Resend email alerts)*, `ALERT_FROM_EMAIL`, `ALERT_ADMIN_EMAILS`, `ALERT_WEBHOOK_URL` *(optional HTTPS webhook)*, `ALERT_WEBHOOK_SECRET` *(Worker secret, optional HMAC-SHA-256 signing)*, `PAYMENTS_ENABLED`, `PORTAL_ORIGIN`, `PORTAL_ADMIN_DOMAIN`, `CSP_CONNECT_ORIGINS`, `SPHINX_CHAIN_ID`, `SPIF_SITE_DOMAIN`, `SPIF_VERIFIER_URL`, `SPIF_VERIFIER_TOKEN`, `OWNER_REQUIRE_PASSKEY`, `TREASURY_APPROVER_EMAILS`, `WEBAUTHN_RP_ID`, `ICO_NETWORK_MODE`, `BTC_EXPLORER_API_URL`, `ETH_RPC_URL`, `ARB_RPC_URL`, `BSC_RPC_URL`, `POLYGON_RPC_URL`, `TRON_API_URL`, `TRON_PRO_API_KEY`, `ZEC_EXPLORER_PRIMARY_URL`, `ZEC_EXPLORER_SECONDARY_URL`, `ETH_USDT_TESTNET_CONTRACT`, `ARB_USDT_TESTNET_CONTRACT`, `BSC_USDT_TESTNET_CONTRACT`, `POLYGON_USDT_TESTNET_CONTRACT`, `TRON_USDT_TESTNET_CONTRACT`, `BTC_WATCH_ONLY_XPUB`, `ZEC_WATCH_ONLY_XPUB`, `EVM_WATCH_ONLY_XPUB`, `TRON_WATCH_ONLY_XPUB`.
- **Express (`main/server/`):** Disabled in production unless `ENABLE_EXPRESS_PORTAL_API=true`. Uses the same verifier/xpub variable names plus `NODE_ENV`, `APP_URL`, `ALLOWED_ORIGIN`, `COOKIE_SAMESITE`, `OWNER_EMAIL`, `AUTH_KEY_ENCRYPTION_SECRET`, `SPHINX_AUTH_STORAGE`, `SPHINX_DATA_DIR`, `SPHINX_ICO_PERSIST`.
- **Frontend Vite builds:** `VITE_FIREBASE_APPCHECK_SITE_KEY`, `VITE_GA_MEASUREMENT_ID`, `VITE_SPHINX_RPC_URL`, `VITE_SPHINX_EXPLORER_API_URL`, `DISABLE_HMR`.

## 1. Staging Verification (Cloudflare Worker + D1)

```sh
npx wrangler d1 list
npx wrangler d1 info sphinx-ico-portal-staging
npx wrangler deploy --dry-run --env staging
npx wrangler d1 migrations apply sphinx-ico-portal-staging --env staging --remote
npx wrangler deploy --env staging
```

Confirm staging uses `PAYMENTS_ENABLED="false"`, `APP_ENV=staging`, isolated D1 `sphinx-ico-portal-staging`, and separate secrets stored via `npx wrangler secret put <NAME> --env staging`.

## 2. Production D1 Backup & Checkpoint

```sh
umask 077
export SPHINX_RELEASE_DIR="$HOME/sphinx-release-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$SPHINX_RELEASE_DIR"
npx wrangler d1 export sphinx-ico-portal --remote --output "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sql"
sqlite3 "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sqlite3" < "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sql"
sqlite3 "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sqlite3" 'PRAGMA integrity_check;'
npx wrangler d1 time-travel info sphinx-ico-portal
```

## 3. Apply D1 Migrations & Deploy Worker (**PRODUCTION WRITE**)

```sh
npx wrangler d1 migrations apply sphinx-ico-portal --remote
npx wrangler versions upload --message "Production Worker release"
npx wrangler versions deploy <NEW_VERSION_ID>@10% <OLD_VERSION_ID>@90% --yes
curl --fail-with-body --silent --show-error https://sphinxfnd.org/api/health
curl --fail-with-body --silent --show-error https://sphinxfnd.org/api/blog?limit=1
curl --fail-with-body --silent --show-error https://investor.sphinxfnd.org/api/auth/me
npx wrangler versions deploy <NEW_VERSION_ID>@100% --yes
```

## 3a. Rollback Steps (Worker & D1)

1. **Immediate traffic stop (no deploy needed):** Engage the persistent payment kill switch via `POST /api/admin/ops/kill-switch` with `{ "engaged": true, "reason": "..." }` (blocks quotes, order verifications, manual payments, and approvals immediately even if `PAYMENTS_ENABLED="true"`).
2. **Rollback Worker code/assets/config:**
   ```sh
   npx wrangler versions deploy <OLD_VERSION_ID>@100% --yes
   ```
3. **Rollback D1 data via Time Travel bookmark (preferred for schema/data corruption):**
   ```sh
   # Use the bookmark captured in Section 2 before running migrations:
   npx wrangler d1 time-travel restore sphinx-ico-portal --bookmark <PRE_MIGRATION_BOOKMARK>
   ```
4. **Targeted rollback SQL (if reverting migration `0008` only without losing investor/order rows):**
   ```sql
   DROP TABLE IF EXISTS alert_outbox;
   DROP TABLE IF EXISTS ops_error_events;
   DELETE FROM portal_config WHERE key = 'payment_kill_switch';
   DELETE FROM d1_migrations WHERE name = '0008_ops_alerts_and_kill_switch.sql';
   ```
   *(Never drop `investor_auth_credentials`, `recovery_holds`, or `ico_credited_outputs` after live traffic begins; restore from the verified SQL backup or Time Travel bookmark instead.)*
5. **Re-verify:** After any restore, run `PRAGMA integrity_check;`, check `GET /api/health`, and verify `payment_kill_switch` and `PAYMENTS_ENABLED="false"` before opening traffic.

## 4. Express Operational Note

In production (`NODE_ENV=production`), Express `/api/auth/hardened` and `/api/ico` stay disabled (`503`) unless `ENABLE_EXPRESS_PORTAL_API=true` is explicitly set. If ever enabled, `AUTH_KEY_ENCRYPTION_SECRET` is mandatory (fails closed if unset in durable file mode), `SPHINX_DATA_DIR` must sit on persistent storage with `0700`/`0600` permissions, and `OWNER_REQUIRE_PASSKEY` must not be set to `"false"`.

## 5. Admin & Blog Bootstrap (D1)

```sh
node scripts/create-admin-mfa-setup-token.mjs ico <BOOTSTRAP_ADMIN_EMAIL> production
node scripts/create-admin-mfa-setup-token.mjs blog <FIREBASE_UID> production
```

## 6. Firestore Rules

Only after passing `npm --prefix main run test:firestore-rules` in a Java-enabled environment:

```sh
npx firebase-tools deploy --only firestore:rules --project sphinx-fnd
```
