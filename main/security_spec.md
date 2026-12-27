# Legacy Firestore Blog Security Specification (Superseded)

This earlier specification described a retired design where the browser wrote blog posts and administrator records directly to Firestore. Do not use it as the current authorization model.

Current architecture (verified against code):

- **Production backend (`worker/` + D1):** Cloudflare Worker (`worker/main.js`) + D1 (`sphinx-ico-portal`) configured in `wrangler.json` with **`PAYMENTS_ENABLED="false"`**. Includes Google-only investor/admin auth with strict 4-step registration and 3-step login (`worker/investor-auth.js`, `worker/auth-crypto.js`, migration `0007`), salted `HMAC-SHA-256` secret peppering (`AUTH_PEPPER` / `AUTH_PEPPER_VERSION`), 80-bit unbiased recovery codes for both investors and admins, operational monitoring/redacted logs/Resend retryable alerts/persistent payment kill switch/fail-closed startup checks (`worker/ops.js`, migration `0008`), watch-only multi-asset checkout (`worker/ico-checkout.js`, migration `0006`), atomic D1 derivation counters, single-credit output ledger (`ico_credited_outputs`), concurrent stage caps, reorg holds, 2-approval 24-hour treasury timelock, 48-hour recovery holds, and pure Web Crypto ES256/RS256 owner passkeys (`worker/governance.js`). **Argon2id (`19 MiB` RAM) cannot reliably run on Workers.** **No treasury addresses or xpubs exist yet** — unconfigured assets/networks show **"Not yet available"** and reject quotes/orders. Seller pools are blank (`[]`), so no stage or quote can open (`409 SELLER_POOLS_REQUIRED`). Claiming returns `403`.
- **Express backend (`main/server.ts`):** Money and login routes (`/api/auth/hardened` and `/api/ico`) remain **disabled in production** (`503 EXPRESS_PORTAL_DISABLED_IN_PRODUCTION`) unless `ENABLE_EXPRESS_PORTAL_API=true`.
- **Unresolved items:** No treasury addresses or xpubs exist yet; **zero funded testnet deposit txids exist yet**; real-wallet `xpub` address verification is pending; supply mismatches A, B, and C remain unresolved without edits; SPHINCS+ is **not** used in login; migrations `0006`–`0008` and Worker secrets (`AUTH_PEPPER`, `RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `ALERT_ADMIN_EMAILS`) must be applied remotely during staging/deployment.
- **Firestore (`main/firestore.rules`):** Retained only for read-only access to legacy published blog posts. Rules emulator tests require Java and were not run in this container.

## Feature Status Summary

| Feature | Worker (`worker/`) | Express (`main/server/`) | Live in production | Tested |
| --- | --- | --- | --- | --- |
| Argon2id hashing | **No** (Worker uses salted `HMAC-SHA-256` with `AUTH_PEPPER`) | Yes | No (Express disabled in prod) | Yes (Express + Worker HMAC) |
| Investor MFA (Google + 128-bit passphrase + TOTP + 10 × 80-bit codes) | **Yes** (`worker/investor-auth.js`, migration `0007`) | Yes | Not live-verified (migrations `0007`–`0008` + `AUTH_PEPPER` pending) | Yes (`worker/portal.test.mjs`, `worker/ops-readiness.test.mjs`, 61/61 PASS) |
| Alerts, redacted errors, kill switch & fail-closed startup checks | **Yes** (`worker/ops.js`, migration `0008`, `*/5` cron) | No | Not live-verified (`RESEND_API_KEY` pending) | Yes (`worker/ops-readiness.test.mjs`) |
| WebAuthn passkey | **Yes** (ES256/RS256 Web Crypto) | Yes | Not live-verified (migrations `0006`–`0008` pending) | Yes (Worker ES256 ceremony) |
| 48-hour lost-factor hold | **Yes** (`recovery_holds` + outbound alert outbox) | Yes | Not live-verified (migrations `0006`–`0008` pending) | Yes |
| 2-approval 24h treasury timelock | **Yes** (`treasury_proposals` + outbound alerts) | Yes | Not live-verified (migrations `0006`–`0008` pending) | Yes |
| BTC / ETH / ZEC checkout | **Yes** (`worker/ico-checkout.js`) | Yes | No (`PAYMENTS_ENABLED="false"`; no xpubs set) | Mocked unit & route tests only (no funded txid) |
| USDT checkout (5 chains, BSC 18d) | **Yes** (`worker/ico-checkout.js`) | Yes | No (`PAYMENTS_ENABLED="false"`; no xpubs set) | Mocked unit & route tests only (no funded txid) |
| Dashboards | Yes (`ico-portal/`) | Yes (`main/`) | Worker configured (not live-verified from this container) | Yes |
| Blank seller pool guard | Yes (`409`) | Yes (`409`) | Yes (pools blank `[]`) | Yes |
| SPX claiming | Disabled (`403`) | Disabled by default | No | Yes |
| SPHINCS+ login verification | Not in login | Not in login (`planned_not_live`) | No | Unconfigured `503` check (Worker) |

See [`../README.md`](../README.md), [`../ico-portal/README.md`](../ico-portal/README.md), [`../SECURITY.md`](../SECURITY.md), and [`../RELEASE_RUNBOOK.md`](../RELEASE_RUNBOOK.md) for full details (env variable names only; BTC/ETH/ZEC rates are examples only).
