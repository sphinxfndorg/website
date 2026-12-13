# Website, ICO portal, and blog release runbook

This runbook is for the `website` Worker and its `sphinx-ico-portal` D1 database. It covers the current checked-in migrations (`0001_portal_auth.sql` through `0005_firebase_portal_auth.sql`), Worker-enforced TOTP, the Go SPIF verifier, Firebase blog export, and Firestore rules.

**This document does not execute any release command.** Commands marked **PRODUCTION WRITE** change Cloudflare/Firebase configuration or production data. Do not run them until the checks and approvals in that step pass.

## Release gates

1. **Payment gate:** the Worker permits submissions and approvals only when `PAYMENTS_ENABLED` is exactly the string `true`; missing, empty, false, or other values fail closed. The checked-in `wrangler.json` sets it to `false`. The portal UI reports payments as closed from server state, and admins cannot change this setting from the dashboard. Keep it false until testing and legal review are complete. Claims remain hard-disabled.
2. **Blog import gate:** blog HTML is parsed with parse5 and sanitized through a shared allowlist before storage, import, API response, and rendering. Basic formatting and HTTPS/relative links are retained; images are retained only for same-site relative paths and the approved Sphinx hostnames. Scripts, event handlers, styles, iframes, unsafe URLs, and non-approved remote images are removed. Import preview lists every post whose normalized sanitized content differs from its source. Review this report and verify the staged rendering before applying the import.
3. **Staging gate:** `wrangler.json` defines `website-staging`, `spx-staging.sphinxfnd.org` and `adm-staging.sphinxfnd.org`, isolated `sphinx-ico-portal-staging` D1, separate variables, and `PAYMENTS_ENABLED="false"`. Its configured D1 ID is `7f8f3f0d-72c7-4152-b71b-219fbe4576d0`; confirm that exact database exists in the intended Cloudflare account before applying migrations or deploying. A dry run does not prove database or DNS existence. Complete the staging checklist below before any production release.
4. **Environment proof gate:** the Worker and Go verifier accept only the site domain assigned to their `APP_ENV`/`SPIF_ENVIRONMENT`: production `spx.sphinxfnd.org`, staging `spx-staging.sphinxfnd.org`. USI uses the same environment selection and rejects unknown/mismatched domains. Keep verifier tokens, URLs, and replay databases separate by environment.
5. **Migration gate:** migrations are forward-only. Do not attempt to undo an applied migration with ad hoc SQL. The D1 rollback procedure below uses Time Travel and overwrites data after the checkpoint.

## Staging environment setup (must pass before production steps)

Wrangler `vars` and bindings do not inherit into named environments. The staging environment repeats its required non-secret settings and binds `DB` to a distinct named database. Top-level `keep_vars: true` preserves variables configured in the Cloudflare dashboard during later deploys; Wrangler secrets are preserved separately. The current staging binding is already populated in `wrangler.json`; verify it against the Cloudflare account before making changes. If the database is missing from that account, stop and create it, then record the returned UUID in the existing binding. See [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) and [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/).

Check the configured staging database (read-only):

```sh
npx wrangler d1 list
npx wrangler d1 info sphinx-ico-portal-staging
npx wrangler deploy --dry-run --env staging
```

**Check:** the name and UUID reported by `d1 info` match the staging binding; dry-run reports `website-staging`, the staging D1 name, `APP_ENV=staging`, `SPIF_SITE_DOMAIN=spx-staging.sphinxfnd.org`, `PORTAL_ORIGIN=https://spx-staging.sphinxfnd.org`, and `PAYMENTS_ENABLED=false`. The production database ID and routes must not appear as staging targets.

**Rollback:** these checks are read-only. If the staging database is absent or the ID differs, stop before migration/deploy. Create or repair only the staging database binding after verifying the target account; never reuse or delete the production database.

After the staging D1 UUID is checked in `wrangler.json`, apply migrations to that staging database before the first Worker deploy:

```sh
npx wrangler d1 migrations apply sphinx-ico-portal-staging --env staging --remote
npx wrangler d1 migrations list sphinx-ico-portal-staging --env staging --remote
npx wrangler d1 execute sphinx-ico-portal-staging --env staging --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

**Check:** the staging migration list shows migrations `0001` through `0005` applied and expected tables exist. Confirm each command targets only the staging D1 UUID recorded in `wrangler.json`.

Before deployment, in Firebase Authentication for `sphinx-fnd`, enable Email/Password and Google providers and add both `spx-staging.sphinxfnd.org` and `adm-staging.sphinxfnd.org` as authorized domains. This Firebase Console change is a **STAGING WRITE** and requires project access in the Console.

Create the staging Worker and custom domain with the first staging deployment:

```sh
npx wrangler deploy --env staging
```

**Check:** Cloudflare shows Worker `website-staging`, domain `spx-staging.sphinxfnd.org`, and the separately created staging D1 with the configured UUID. Confirm `website-staging` has `PAYMENTS_ENABLED=false`. Admin enrollment remains unavailable until the MFA encryption secret is configured.

After the Worker exists, configure its secrets separately from production. `wrangler secret put` creates and deploys a Worker version immediately, so never use it for production in this staging sequence. Generate a unique staging encryption key in a password manager, enter it only at Wrangler's hidden prompt, and do not put it in command arguments or repository files:

```sh
npx wrangler secret put MFA_ENCRYPTION_KEY --env staging
npx wrangler secret list --env staging
```

Only after the staging verifier is running and has passed its checks, add the same verifier token to the staging Worker using `npx wrangler secret put SPIF_VERIFIER_TOKEN --env staging`. This also publishes a staging Worker version. Keep the verifier token out of `wrangler.json`; keep `PAYMENTS_ENABLED` set to `false`.

After secrets are in place, run the staging deployment command once more to publish the current checked-in code/configuration:

```sh
npx wrangler deploy --env staging
```

**Check:** confirm `MFA_ENCRYPTION_KEY` appears by name in the staging secret list (its value must remain hidden), and confirm `website-staging` still has `PAYMENTS_ENABLED=false`, the staging D1 UUID, and both admin systems requiring an active TOTP session.

**Rollback:** roll `website-staging` back to its previous version (or disable the staging Worker), remove the staging custom domain/route, and preserve or delete only the staging D1 after checking its contents. D1 migrations are forward-only; do not reverse them with ad hoc SQL. Never point staging at `sphinx-ico-portal`.

Because named-environment `vars` and secrets are isolated, configure a separate staging `MFA_ENCRYPTION_KEY` and `SPIF_VERIFIER_TOKEN` for `website-staging`; use the staging verifier URL and replay DB. `keep_vars: true` retains dashboard variables on future Wrangler deploys. Never use production secrets in staging.

Run a staging verifier with `SPIF_ENVIRONMENT=staging`, `SPIF_SITE_DOMAIN=spx-staging.sphinxfnd.org`, chain ID `7331`, and a staging-only replay store. In USI, launch the staging build/session with those same two environment values. Production verifier and USI configuration use `SPIF_ENVIRONMENT=production` and `SPIF_SITE_DOMAIN=spx.sphinxfnd.org`. The protocol verifier refuses a domain that does not exactly match its allowlisted environment.

**Check:** on staging only, create and sign an ownership challenge, verify it with the staging verifier, and confirm a staging proof sent to the production verifier is rejected. Confirm staging payments remain closed and staging blog/admin actions write only to staging D1.

**Rollback:** disable staging proof verification by removing its verifier URL/token, stop the staging verifier without deleting its replay DB, and roll back/disable only `website-staging`. No production service is changed by this rollback.

## 1. Confirm account, target, and release inputs

From the website repository root:

```sh
npx wrangler whoami
npx wrangler --version
npx wrangler d1 info sphinx-ico-portal
npx wrangler d1 migrations list sphinx-ico-portal --remote
```

**Check:** confirm the authenticated Cloudflare account is the intended account, the database name/ID match [`wrangler.json`](wrangler.json), D1 is not a test database, and identify every unapplied migration. Current checked-in migration files are `0001_portal_auth.sql` through `0005_firebase_portal_auth.sql`. Resolve unexpected database state or unknown migrations before continuing.

**Rollback:** none; these are read-only inspection commands. Stop if the account or database ID is wrong.

Also verify the release source locally before any production write:

```sh
npm run lint
npm run build
node --test worker/portal.test.mjs
(cd ../protocol && go test ./...)
(cd main && npm run test:firestore-rules)
```

**Check:** all commands must exit 0. The Firestore emulator command requires npm registry access to install its test helper and Firebase CLI/emulator downloads. It must pass before deploying the Firestore rules. Do not substitute the Firebase Rules Playground for the automated allow/deny tests.

**Rollback:** none; these are local checks. Fix failures before proceeding. The protocol test command assumes the sibling protocol repository is at `../protocol`.

## 2. Back up D1 and record a recovery point

D1 exports contain account, payment, audit, and blog data. Store them outside the repository with owner-only permissions; never attach them to a ticket or commit them.

```sh
umask 077
export SPHINX_RELEASE_DIR="$HOME/sphinx-release-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$SPHINX_RELEASE_DIR"
npx wrangler d1 export sphinx-ico-portal --remote --output "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sql"
sqlite3 "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sqlite3" < "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sql"
sqlite3 "$SPHINX_RELEASE_DIR/sphinx-ico-portal-before.sqlite3" 'PRAGMA integrity_check;'
npx wrangler d1 time-travel info sphinx-ico-portal
```

**Check:** `PRAGMA integrity_check` must print `ok`. Save the current Time Travel bookmark shown by Wrangler as `PRE_RELEASE_BOOKMARK`, plus the export path and database ID in the release record. Securely copy the SQL export to the approved backup store. D1 export is a full logical backup; D1 Time Travel is the fast recovery point. Cloudflare notes that D1 export can block database requests while it runs, so perform it in the approved maintenance window. See [D1 export/import](https://developers.cloudflare.com/d1/best-practices/import-export-data/) and [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).

**Rollback:** no database change has occurred. If the export or integrity check fails, stop. Re-run the export to a new file; do not proceed without a verified backup and checkpoint.

## 3. Configure Firebase sign-in and Worker-enforced TOTP

ICO investor and administrator sign-in use Firebase Authentication on the Spark plan. Enable only the Firebase Authentication Email/Password and Google providers in project `sphinx-fnd`; do not upgrade to Identity Platform. Add `spx.sphinxfnd.org`, `adm.sphinxfnd.org`, `spx-staging.sphinxfnd.org`, `adm-staging.sphinxfnd.org`, and `localhost` to Authentication → Settings → Authorized domains. Keep Firebase email verification enabled and review the email templates and Spark quotas.

For every portal sign-in, the Worker verifies the Firebase ID token signature, key ID, issuer, audience, expiry, issue time, verified-email claim, supported provider (`password` or `google.com`), and recent `auth_time`. It calls Firebase Auth account lookup to reject disabled users and revoked tokens. It then requires an invited/active D1 email row, rejects disabled D1 users, and binds `firebase_uid` once. The D1 role remains authoritative. The Worker issues a 30-minute session for investors; ICO admins receive a challenge and must complete Worker TOTP before any admin endpoint works. Every admin API also checks D1 role, TOTP session expiry, same-origin, and CSRF.

Configure only `MFA_ENCRYPTION_KEY` for TOTP and, if the SPIF verifier is enabled, `SPIF_VERIFIER_TOKEN`. `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, and `BOOTSTRAP_ADMIN_EMAIL` are already declared as non-secret Worker configuration. Firebase's web API key is public and is used only for account-status lookup. No Worker password hash, password pepper, password reset link, or admin bearer bootstrap credential is part of the portal login design. Firebase handles password storage and reset. The initial production `MFA_ENCRYPTION_KEY` was disclosed in chat; replace it with a new private value before first MFA enrollment. If any authenticator seed is already encrypted with that key, coordinate re-enrollment before replacing it.

Generate a single-use D1 setup token separately for initial provisioning or a verified lost-phone recovery:

```sh
node scripts/create-admin-mfa-setup-token.mjs ico <bootstrap-email> production
# For an existing admin, use the D1 users.id as the subject instead.
node scripts/create-admin-mfa-setup-token.mjs ico <ICO_USER_ID> production
```

The token generator prints a token and a D1 insert command. Run the insert against the matching environment and deliver the raw token through a channel separate from the administrator's Firebase account. For initial bootstrap, the D1 setup token subject is the exact `BOOTSTRAP_ADMIN_EMAIL`; the Worker creates that first admin row only after the matching verified Firebase identity signs in. The administrator opens `https://adm.sphinxfnd.org/login?bootstrap=1` (or `https://adm-staging.sphinxfnd.org/login?bootstrap=1` for staging), signs in to Firebase, enters the setup token, sets up Google Authenticator, and submits a valid first code before MFA activates. For existing-admin recovery, first verify identity out of band, revoke that subject's sessions, old MFA credential/recovery codes/enrollments/challenges/setup tokens, issue a new setup token bound to its D1 user ID, and use the existing-admin enrollment flow. Never reset based only on email access.

TOTP uses RFC 6238, HMAC-SHA1, six digits, 30-second period, and at most one time step of drift. A time-step counter can be accepted once. Ten one-time recovery codes are displayed at activation and stored only as hashes. The enrollment UI displays the one-time manual key and `otpauth` URI; local QR rendering is not currently implemented, so verify and document this manual enrollment in staging before production onboarding. `MFA_ENCRYPTION_KEY` must be backed up securely and different per environment; losing it requires verified MFA re-enrollment because encrypted seeds cannot be recovered.

**Check:** verify wrong/expired/reused setup tokens, invalid first code, wrong/reused TOTP and recovery codes, expired sessions, missing CSRF, investor calls to admin APIs, uninvited email, UID mismatch, unverified email, invalid Firebase signature/issuer/audience/expiry/provider, disabled Firebase account, revoked token, and disabled D1 account all fail. For primary blog bootstrap, test that the configured verified Google identity plus an exact UID-bound token succeeds, while wrong email, wrong UID, missing/expired/reused token, disabled/revoked Firebase account, and an already-provisioned primary are rejected; confirm the success creates only the primary UID allowlist row and starts TOTP enrollment. Confirm successful email/password and Google investor sign-in only work for invited emails, first login binds UID once, and all admin APIs succeed only after TOTP. Confirm `PAYMENTS_ENABLED` remains exactly `false`.

**Rollback:** restore the prior Worker only if the prior authentication design remains safe for the data in that environment. Keep `0005` applied; do not recreate password hashes or token links. If Firebase auth or verification is unavailable, login fails closed. Preserve the MFA encryption key and D1 records for recovery.

## 4. Set up the Go SPIF verifier

The portal calls a fixed HTTPS URL with a bearer token; `SPIF_VERIFIER` is not a Worker service binding. The Go service must be behind a private network tunnel (or equivalent), listen on loopback, use persistent storage for its replay database, and run as a single instance for that replay store. The Worker caller sends only `Authorization: Bearer …`.

On the verifier host, from the protocol repository:

```sh
go test ./src/usi/spifproof ./src/usi/core/sign ./src/core/sthincs/sign/backend
go build -o /tmp/sphinx-spif-proof-verifier ./src/usi/spif-proof-verifier
getent passwd sphinx >/dev/null || sudo useradd --system --home-dir /var/lib/sphinx --create-home --shell /usr/sbin/nologin sphinx
sudo install -o root -g root -m 0755 /tmp/sphinx-spif-proof-verifier /usr/local/bin/sphinx-spif-proof-verifier
sudo install -d -o sphinx -g sphinx -m 0700 /var/lib/sphinx/spif-proof
sudo install -d -o root -g sphinx -m 0750 /etc/sphinx-spif-proof
openssl rand -base64 48
```

Generate one token and place it in a root-readable service environment file on the verifier host. Use `sudoedit /etc/sphinx-spif-proof/environment` to set:

```text
SPHINX_CHAIN_ID=7331
SPIF_ENVIRONMENT=production
SPIF_SITE_DOMAIN=spx.sphinxfnd.org
SPIF_VERIFIER_TOKEN=<same-generated-random-token>
SPIF_VERIFIER_ADDR=127.0.0.1:8787
SPIF_REPLAY_DB=/var/lib/sphinx/spif-proof/replay
```

Record the token in the approved secret manager so the exact same value can be added to the Worker secrets JSON after verifier staging checks. Do not place it in `wrangler.json` or a shell command argument.

Set the file owner to `root:sphinx` and mode `0640`. Install the systemd unit, then start it:

```sh
sudo chown root:sphinx /etc/sphinx-spif-proof/environment
sudo chmod 0640 /etc/sphinx-spif-proof/environment
sudo tee /etc/systemd/system/sphinx-spif-proof-verifier.service >/dev/null <<'EOF'
[Unit]
Description=Sphinx SPIF ownership proof verifier
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=sphinx
Group=sphinx
EnvironmentFile=/etc/sphinx-spif-proof/environment
ExecStart=/usr/local/bin/sphinx-spif-proof-verifier
Restart=on-failure
RestartSec=3
UMask=0077
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/sphinx/spif-proof

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now sphinx-spif-proof-verifier
sudo systemctl status --no-pager sphinx-spif-proof-verifier
```

Add an ingress to the existing Cloudflare Tunnel configuration:

```yaml
ingress:
  - hostname: <verifier-host>
    service: http://127.0.0.1:8787
  - service: http_status:404
```

Route that hostname through the existing tunnel and verify the unauthenticated response:

```sh
cloudflared tunnel route dns <TUNNEL_NAME> <verifier-host>
sudo systemctl restart cloudflared
dig +short <verifier-host>
curl -i -X POST https://<verifier-host>/v1/verify-ownership -H 'Content-Type: application/json' --data '{}'
```

The Tunnel hostname must route HTTPS to `http://127.0.0.1:8787`. The unauthenticated request is expected to return `401`; do not treat it as a valid-proof test. Run the Go end-to-end test above with a real USI-generated fixture and run a staging portal challenge/verify round trip before configuring the production Worker URL/token.

**Check:** service is active; listener is loopback-only; replay storage survives restart; HTTPS Tunnel route works; unauthenticated request returns `401`; production tests reject a real staging signature while the staging verifier accepts it; tampered, wrong-key, wrong-address, expired, and reused proofs fail. Confirm the production verifier uses `SPIF_ENVIRONMENT=production`, chain ID `7331`, and `SPIF_SITE_DOMAIN=spx.sphinxfnd.org`.

**Rollback:** run `sudo systemctl disable --now sphinx-spif-proof-verifier`, remove its ingress from the Tunnel config, and delete the verifier hostname’s DNS route in Cloudflare DNS. Leave the production Worker verifier URL/token unset. If a token was exposed, generate a new one and replace it on the verifier host and Worker together. Do not delete the replay database during a restart/rollback.

## 5. Prepare Worker secrets and D1 migrations

Create a private secrets file outside the repository. It is consumed by the staged `versions upload` in step 9; do not run `wrangler secret put` for each value during staging because `secret put` immediately deploys a version. The email is a non-secret Wrangler variable. Add `SPIF_VERIFIER_TOKEN` only after the verifier has passed its staging checks; this does not open payments while `PAYMENTS_ENABLED` remains `false`.

```sh
umask 077
node --input-type=module -e 'import {randomBytes} from "node:crypto"; import {writeFileSync} from "node:fs"; const secrets={MFA_ENCRYPTION_KEY:randomBytes(32).toString("base64url")}; writeFileSync("/private/tmp/website-release-secrets.json",JSON.stringify(secrets),{mode:0o600,flag:"wx"})'
```

When the verifier is ready, add `SPIF_VERIFIER_TOKEN` as another property in the secrets JSON using the same value configured on the verifier host, and add `SPIF_VERIFIER_URL` to Wrangler `vars`. Keep `PAYMENTS_ENABLED` set to `false`.

Keep `MFA_ENCRYPTION_KEY` and `SPIF_VERIFIER_TOKEN` as distinct random secrets of at least 32 bytes. Payment submissions and approvals stay disabled unless `PAYMENTS_ENABLED` is exactly `true`; the dashboard cannot change this Worker environment value.

Apply every pending migration in order only after the backup and security review:

```sh
npx wrangler d1 migrations apply sphinx-ico-portal --remote
npx wrangler d1 migrations list sphinx-ico-portal --remote
npx wrangler d1 execute sphinx-ico-portal --remote --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','sessions','spif_link_challenges','blog_posts','blog_admins','blog_audit_events') ORDER BY name"
npx wrangler d1 execute sphinx-ico-portal --remote --command "PRAGMA table_info(users)"
```

**Check:** Wrangler reports each pending migration applied; `migrations list` shows `0001` through `0005`; the table query returns the expected portal, blog, and admin MFA tables. `PRAGMA table_info(users)` includes `firebase_uid` and no `password_hash`. `0003_blog_d1.sql` adds `blog_posts`, `blog_admins`, and append-only `blog_audit_events`; `0004_admin_totp.sql` adds the MFA tables; `0005_firebase_portal_auth.sql` binds D1 users to Firebase UIDs and removes D1 password hashes and invite/reset token rows. Stop if a migration fails or the schema differs.

**Rollback:** if only additive migrations were applied and no data is damaged, leave the new tables in place and roll back application code only. If a migration damaged production data, stop writes and restore the recorded checkpoint with the destructive command below only after approval:

```sh
npx wrangler d1 time-travel restore sphinx-ico-portal --bookmark=<PRE_RELEASE_BOOKMARK>
```

This overwrites the database and loses every write since the checkpoint. Verify the target name and checkpoint twice. Keep the logical SQL export for forensic/manual recovery; do not blindly replay it into the same populated database.

## 6. Export Firestore content and review the import preview

Use the `foundersphinx@gmail.com` Firebase project account with Firestore read permissions. Firebase Admin SDK uses Application Default Credentials; the script does not need a service-account key in the repo.

```sh
npm install --prefix main --no-save firebase-admin
gcloud auth application-default login
node scripts/migrate-firestore-blog.mjs export
node scripts/migrate-firestore-blog.mjs import
```

The default export is `tmp/firestore-blog-export.json` (ignored by Git). It contains post/editor records and is sensitive. The default import command is preview-only, lists every post whose content changes during normalization/sanitization, and does not contact D1 or write data. It needs no Cloudflare token. Inspect the export and every `CONTENT_CHANGED` entry for post ID and slug, plus editor UID/email, status, timestamps, and sanitized markup. Confirm D1 migration `0003` has completed.

**Formatting confirmation:** import keeps allowed HTML formatting, HTTPS/relative links, and images from approved sources. It removes unsafe markup and URLs, and normalizes HTML serialization, so it is not byte-for-byte lossless. Markdown remains text and uses the existing Markdown renderer. Content differences are called out individually by the preview. Review them and exercise all styles in staging before live import.

**Check:** export counts and IDs match the Firestore collections; preview counts are expected; no post fails the script’s validation; sanitized output has been manually reviewed; all CMS admins to preserve have verified Firebase UIDs and emails. After import, update `content/approved-blog.json` only with editorially approved posts and run the integrity check against staging.

**Rollback:** preview has no changes, so no rollback is needed. After an applied import, stop blog writes and use the pre-import Time Travel checkpoint only if the full data-loss implications are accepted. Because inserts use `INSERT OR IGNORE`, do not issue broad deletes by status/category to reverse them; compare pre/post exports and restore only after review.

## 7. Import reviewed blog data

Only after staging proves the transformed content and links/images are acceptable, set the Cloudflare API environment values in the shell (do not save them in a file or repository):

```sh
read -r CF_ACCOUNT_ID
export CF_ACCOUNT_ID
export CF_D1_DATABASE_ID='f32012d7-1e06-47b6-9301-a158bc167c5f'
read -s -r CF_API_TOKEN
export CF_API_TOKEN
node scripts/migrate-firestore-blog.mjs import --apply
unset CF_API_TOKEN CF_ACCOUNT_ID CF_D1_DATABASE_ID
```

**PRODUCTION WRITE.** The import writes parameterized D1 statements. The token is sensitive; use a short-lived Cloudflare token scoped to the target account’s D1 edit permissions. The database ID above is from the checked-in Wrangler config; re-confirm it in step 1.

**Check:** the importer completes without errors. Run read-only counts and inspect posts/statuses:

```sh
npx wrangler d1 execute sphinx-ico-portal --remote --command "SELECT status,COUNT(*) AS posts FROM blog_posts GROUP BY status ORDER BY status"
npx wrangler d1 execute sphinx-ico-portal --remote --command "SELECT COUNT(*) AS delegated_editors FROM blog_admins WHERE revoked_at IS NULL"
```

Compare counts against the reviewed export; inspect every preview-reported changed post and spot-check sanitized content. Do not proceed if counts or formatting differ unexpectedly.

**Rollback:** stop edits and publishing. Restore the pre-import D1 checkpoint only with an approved maintenance window; it rewinds all D1 tables, not just blog data. Do not delete by category or all imported timestamps because the script is `INSERT OR IGNORE` and may have skipped existing rows.

## 8. Set up the primary administrator and editor roles

There are two distinct administrator roles:

- **ICO portal admin:** a D1 `users.role='admin'` account created once through `/api/auth/bootstrap-admin`. Use the email set by `BOOTSTRAP_ADMIN_EMAIL`; no default account exists.
- **Blog primary admin:** a verified Firebase Google identity matching `BLOG_ADMIN_EMAIL` in [`wrangler.json`](wrangler.json), currently `foundersphinx@gmail.com`. On first setup, the Worker creates the D1 UID allowlist row only after that identity presents a one-time setup token bound to its Firebase UID. The blog primary can then add/revoke delegated blog editors after completing TOTP.

After the Worker and blog CMS are live, open `https://sphinxfnd.org/admin/blog` and sign in with the verified Google account matching `BLOG_ADMIN_EMAIL`. Copy the Firebase UID shown on the restricted-access page. Create a one-time token for that exact UID and production environment:

```sh
node scripts/create-admin-mfa-setup-token.mjs blog <FIREBASE_UID> production
```

Run the D1 insert command printed by the script, then deliver the raw token to the primary editor through a channel separate from Google sign-in. The primary editor enters it on the CMS page. The Worker verifies the Google identity, configured primary email, active Firebase account, recent authentication, and unused/unexpired UID-bound token; it then creates the primary `blog_admins` row and starts TOTP enrollment. The editor must confirm the first authenticator code and save the one-time recovery codes. Subsequent editors sign in with Google, provide their Firebase UID to the primary editor, and are added from the CMS **Editors** panel. They enroll TOTP with a separate one-time token generated for their UID.

## 9. Upload and gradually deploy the Worker

Before upload, verify `wrangler.json` includes production `APP_ENV`, exact `SPIF_SITE_DOMAIN=spx.sphinxfnd.org`, `PAYMENTS_ENABLED: "false"`, any tested production verifier URL, and existing Firebase/blog variables. Confirm `PAYMENTS_ENABLED` is not set to `true` for this release. Top-level `keep_vars: true` preserves dashboard-managed variables on deploy; Wrangler preserves secrets. Named environments do not inherit vars or bindings, so staging declares its own complete vars and D1 binding and must be targeted with `--env staging`.

Upload a version with secrets attached; this does not shift traffic:

```sh
npx wrangler versions upload --secrets-file /private/tmp/website-release-secrets.json --message "Website ICO portal and D1 blog release"
npx wrangler versions list
npx wrangler deployments list --json
```

Record the new `NEW_VERSION_ID` from the upload and the currently active `OLD_VERSION_ID` from deployments. Confirm the uploaded version includes the expected code/config and all static assets. Cloudflare versions include code/assets/config, but D1 contents are not versioned; see [Workers versions and deployments](https://developers.cloudflare.com/workers/versions-and-deployments/).

Start a 10% canary (production traffic, so monitor immediately):

```sh
npx wrangler versions deploy <NEW_VERSION_ID>@10% <OLD_VERSION_ID>@90% --yes
npx wrangler deployments list --json
curl --fail-with-body --silent --show-error https://sphinxfnd.org/api/blog?limit=1
curl --fail-with-body --silent --show-error https://spx.sphinxfnd.org/api/auth/me
```

In a browser, verify ICO Firebase email/password and Google sign-in, email verification, D1 invite enforcement, first UID binding, logout and admin Firebase sign-in plus TOTP, blog Google sign-in plus TOTP, public blog reads, admin page and role checks. Do not create a real payment or claim as a smoke test. Verify `/api/claims` still returns `403`. Check Worker logs/errors and D1 query failures before promoting.

Before promoting, check whether a portal admin already exists:

```sh
npx wrangler d1 execute sphinx-ico-portal --remote --command "SELECT COUNT(*) AS admin_count FROM users WHERE role='admin' AND status='active'"
```

If `admin_count` is zero, create a one-time D1 setup token for `BOOTSTRAP_ADMIN_EMAIL` using the instruction in step 3, insert its hash row in D1, and give the raw token to the administrator out of band. The admin then signs in with the verified Firebase account and finishes enrollment at `https://adm.sphinxfnd.org/login?bootstrap=1`. Do not send or store Firebase passwords, ID tokens, setup tokens, or TOTP seeds in terminal history, tickets, or logs.

**Bootstrap check:** D1 has exactly one active admin matching `BOOTSTRAP_ADMIN_EMAIL`, with its Firebase UID bound; a valid first TOTP code activates MFA; recovery codes are saved; a new login requires Firebase plus TOTP. Investor APIs remain scoped and `PAYMENTS_ENABLED` is still `false`.

**Bootstrap rollback:** if the wrong account is provisioned, stop admin use, disable the D1 account, revoke its sessions and MFA rows after independent identity verification, and use the pre-bootstrap checkpoint only if the consequences of rewinding all D1 tables are accepted. Do not restore a password-login endpoint.

Promote to 100% only after checks pass:

```sh
npx wrangler versions deploy <NEW_VERSION_ID>@100% --yes
npx wrangler deployments list --json
```

**Check:** new deployment is 100%; required routes still point to `website`; public routes return expected responses; admin APIs reject requests without completed TOTP and accept only configured admins; posts match the approved manifest; claims remain blocked. The local app build includes the App Check Enterprise key, but enforcement is not enabled by this runbook.

**Rollback:** immediately return traffic to the recorded old version:

```sh
npx wrangler versions deploy <OLD_VERSION_ID>@100% --yes
npx wrangler deployments list --json
```

Then verify old code and routes serve correctly. Schema `0003` is additive, so leave it in place for an application rollback. If D1 data was damaged, use the separately approved Time Travel recovery in step 5. Cloudflare rollback restores Worker code/config, not D1 data.

## 10. Publish Firestore rules last

Run and pass the emulator rules tests before this step. The local rules allow anonymous reads only for legacy published posts and deny draft/admin reads and every write. Preserve the currently deployed production rules from Firebase Console **Firestore → Rules → History** before publishing; save them outside the repository as `PRE_RELEASE_FIRESTORE_RULES`.

Deploy the reviewed rules to project `sphinx-fnd`:

```sh
npx firebase-tools deploy --only firestore:rules --project sphinx-fnd
```

**PRODUCTION WRITE.** This disables Firestore blog writes. Do it only after the D1-backed blog is live and imported content has passed checks. Published legacy Firestore documents remain readable under the new rules, but the current website blog reads D1.

**Check:** Firebase CLI reports a successful rules release; Firebase Console Rules history shows the new version and timestamp. Re-run local emulator tests and use the Firebase Rules Playground to simulate published read (allow), draft/admin read (deny), and create/update/delete (deny). Confirm the website blog does not depend on Firestore.

**Rollback:** in Firebase Console → Firestore → Rules → History, restore and publish the saved pre-release rules version. If using a saved local copy, restore it to `main/firestore.rules` and run the same deploy command. Then verify the exact restored rules/version. Restoring old rules may reopen Firestore writes; do so only to resolve a live availability incident, and keep D1 CMS as the intended system.

## Release closeout

After successful release, keep the verified D1 export and checkpoint under the organization’s retention policy, remove the temporary secrets file and export from the workstation, remove the one-time bootstrap token after admin verification, and document the Worker version ID, migration list, rules release ID, and test results. Do not delete the verifier replay database. Keep claims disabled and `PAYMENTS_ENABLED` false until an explicitly approved follow-up release.

## References

- [Cloudflare D1 export/import](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
- [Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- [Cloudflare Worker versions](https://developers.cloudflare.com/workers/versions-and-deployments/)
- [Cloudflare gradual deployments](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/)
- [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Firebase Emulator Suite](https://firebase.google.com/docs/rules/emulator-setup)
- [Firebase Firestore Rules testing](https://firebase.google.com/docs/firestore/security/test-rules-emulator)
