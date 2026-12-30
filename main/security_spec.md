# Legacy Firestore Blog Security Specification (Superseded)

This earlier specification described a retired design where the browser wrote blog posts and administrator records directly to Firestore. Do not use it as the current authorization model.

Current architecture (verified against code):

- **Production backend (`worker/` + D1):** Cloudflare Worker (`worker/main.js`) + D1 (`sphinx-ico-portal`) configured in `wrangler.json` with **`PAYMENTS_ENABLED="false"`**, `compatibility_flags: ["nodejs_compat", "fetch_redirect_error"]`, `workers_dev: false`, and `preview_urls: false`. Includes Google-only investor/Owner auth with Turnstile, D1 invitation-only investor registration (`worker/investor-auth.js`, migration `0007`), `OWNER_FIREBASE_UIDS` exact UID allowlist (no Cloudflare Access, no email allowlist), **Argon2id (`m=19456, t=2, p=1`) keyed with `AUTH_PEPPER` + `AUTH_PEPPER_VERSION`** (legacy HMAC passphrase/recovery hashes rejected), 80-bit unbiased recovery codes, Owner 4-step registration with two distinct passkeys, pre-session passkey login, always-on single-use action-bound `X-Owner-Action-Grant` for mutating `/api/admin/*` routes, 24-hour Owner lost-factor recovery hold (`worker/owner-auth.js`, migrations `0009`–`0010`), operational monitoring/redacted logs/Resend retryable alerts/persistent payment kill switch/fail-closed startup checks (`worker/ops.js`, migration `0008`), watch-only multi-asset checkout (`worker/ico-checkout.js`, migration `0006`), atomic D1 derivation counters, single-credit output ledger (`ico_credited_outputs`), concurrent stage caps, reorg holds, 2-approval 24-hour treasury timelock, and 48-hour investor recovery holds (`worker/governance.js`). **No treasury addresses or xpubs exist yet** — unconfigured assets/networks show **"Not yet available"** and reject quotes/orders. Seller pools are blank (`[]`), so no stage or quote can open (`409 SELLER_POOLS_REQUIRED`). Claiming returns `403`.
- **Express backend (`main/server.ts`):** Money and login routes (`/api/auth/hardened` and `/api/ico`) remain **disabled in production** (`503 EXPRESS_PORTAL_DISABLED_IN_PRODUCTION`) unless `ENABLE_EXPRESS_PORTAL_API=true`.
- **Unresolved items:** No treasury addresses or xpubs exist yet; **zero funded testnet deposit txids exist yet**; real-wallet `xpub` address verification is pending; supply mismatches A, B, and C remain unresolved without edits; SPHINCS+ is **not** used in login; verify remote production migration status (`0009`–`0010`) before any production release.
- **Firestore (`main/firestore.rules`):** Retained only for read-only access to legacy published blog posts. Rules tests pass per owner verification.

## Feature Status Summary

| Feature | Worker (`worker/`) | Express (`main/server/`) | Live in production | Tested |
| --- | --- | --- | --- | --- |
| Argon2id hashing | **Yes** (`worker/auth-crypto.js`, Argon2id keyed with `AUTH_PEPPER`; legacy HMAC rejected) | Yes | Requires migrations `0009`–`0010` | Yes |
| Investor MFA (Google + 128-bit passphrase + TOTP + 10 × 80-bit codes) | **Yes** (`worker/investor-auth.js`, migration `0007`, invitation-only, Turnstile) | Yes | Requires remote verification | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`) |
| Alerts, redacted errors, kill switch & fail-closed startup checks | **Yes** (`worker/ops.js`, migration `0008`, `*/5` cron) | No | Requires remote verification | Yes (`worker/ops-readiness.test.mjs`) |
| Owner WebAuthn passkeys & step-up | **Yes** (ES256/RS256 Web Crypto, 2 passkeys, login passkey, always-on `X-Owner-Action-Grant`, 24h Owner hold, migration `0010`) | Yes (Express disabled in prod) | Staging verified live; prod requires `0009`–`0010` | Yes |
| 48-hour lost-factor hold | **Yes** (`recovery_holds` + outbound alert outbox) | Yes | Not live-verified (migrations `0006`–`0008` pending) | Yes |
| 2-approval 24h treasury timelock | **Yes** (`treasury_proposals` + outbound alerts) | Yes | Not live-verified (migrations `0006`–`0008` pending) | Yes |
| BTC / ETH / ZEC checkout | **Yes** (`worker/ico-checkout.js`) | Yes | No (`PAYMENTS_ENABLED="false"`; no xpubs set) | Mocked unit & route tests only (no funded txid) |
| USDT checkout (5 chains, BSC 18d) | **Yes** (`worker/ico-checkout.js`) | Yes | No (`PAYMENTS_ENABLED="false"`; no xpubs set) | Mocked unit & route tests only (no funded txid) |
| Dashboards | Yes (`ico-portal/`) | Yes (`main/`) | Worker configured (not live-verified from this container) | Yes |
| Blank seller pool guard | Yes (`409`) | Yes (`409`) | Yes (pools blank `[]`) | Yes |
| SPX claiming | Disabled (`403`) | Disabled by default | No | Yes |
| SPHINCS+ login verification | Not in login (optional external `/api/investor/spif/verify` fails closed `503`; `SPHINXHASH-128s-robust` 32 B key / 4,864 B sig & `investor*` domains) | Not in login (`/investor/bind-key` returns `503 WALLET_VERIFIER_UNAVAILABLE`; `normalizePublicKeyHex` requires exact 32 bytes) | No | Unconfigured `503` check (Worker) & `main/test/public-key-hex.test.ts` |

See [`../README.md`](../README.md), [`../ico-portal/README.md`](../ico-portal/README.md), [`../SECURITY.md`](../SECURITY.md), and [`../RELEASE_RUNBOOK.md`](../RELEASE_RUNBOOK.md) for full details (env variable names only; BTC/ETH/ZEC rates are examples only).
