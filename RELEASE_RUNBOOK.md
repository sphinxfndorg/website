# Website, ICO portal, and blog release runbook

This runbook is for the `website` Worker and its `sphinx-ico-portal` D1 database. It covers the current checked-in migrations (`0001_portal_auth.sql`, `0002_spif_identity.sql`, `0003_blog_d1.sql`), Cloudflare Access, the Go SPIF verifier, Firebase blog export, and Firestore rules.

**This document does not execute any release command.** Commands marked **PRODUCTION WRITE** change Cloudflare/Firebase configuration or production data. Do not run them until the checks and approvals in that step pass.

## Release gates

1. **Payment gate:** the Worker permits submissions and approvals only when `PAYMENTS_ENABLED` is exactly the string `true`; missing, empty, false, or other values fail closed. The checked-in `wrangler.json` sets it to `false`. The portal UI reports payments as closed from server state, and admins cannot change this setting from the dashboard. Keep it false until testing and legal review are complete. Claims remain hard-disabled.
2. **Blog import gate:** blog HTML is parsed with parse5 and sanitized through a shared allowlist before storage, import, API response, and rendering. Basic formatting and HTTPS/relative links are retained; images are retained only for same-site relative paths and the approved Sphinx hostnames. Scripts, event handlers, styles, iframes, unsafe URLs, and non-approved remote images are removed. Import preview lists every post whose normalized sanitized content differs from its source. Review this report and verify the staged rendering before applying the import.
3. **Staging gate:** `wrangler.json` now defines `website-staging`, the `spx-staging.sphinxfnd.org` custom domain, isolated `sphinx-ico-portal-staging` D1, separate variables, and `PAYMENTS_ENABLED="false"`. Wrangler auto-provisions this staging D1 on the first staging deploy because its ID is intentionally not copied from production. Complete the staging checklist below before any production release.
4. **Environment proof gate:** the Worker and Go verifier accept only the site domain assigned to their `APP_ENV`/`SPIF_ENVIRONMENT`: production `spx.sphinxfnd.org`, staging `spx-staging.sphinxfnd.org`. USI uses the same environment selection and rejects unknown/mismatched domains. Keep verifier tokens, URLs, Access audiences, and replay databases separate by environment.
5. **Migration gate:** migrations are forward-only and `0003` is additive. Do not attempt to undo an applied migration with ad hoc SQL. The D1 rollback procedure below uses Time Travel and overwrites data after the checkpoint.

## Staging environment setup (must pass before production steps)

Wrangler `vars` and bindings do not inherit into named environments. The staging environment repeats its required non-secret settings and binds `DB` to a distinct named database. Top-level `keep_vars: true` preserves variables configured in the Cloudflare dashboard during later deploys; Wrangler secrets are preserved separately. Cloudflare documents these environment and preservation rules in [Wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/), [environment variables](https://developers.cloudflare.com/workers/configuration/environment-variables/), and [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/).

First inspect the merged staging configuration without publishing it:

```sh
npx wrangler deploy --dry-run --env staging
```

**Check:** the dry-run names `website-staging`, uses `APP_ENV=staging`, `SPIF_SITE_DOMAIN=spx-staging.sphinxfnd.org`, `PORTAL_ORIGIN=https://spx-staging.sphinxfnd.org`, and `PAYMENTS_ENABLED=false`, and reports the staging D1 binding `sphinx-ico-portal-staging`, never production D1. No upload or traffic change should occur.

**Rollback:** none; dry-run is local. Stop if Wrangler resolves the production route, assets, or D1 for staging.

Create a Cloudflare Access app for `spx-staging.sphinxfnd.org` with MFA and an administrator-only policy. The first staging deploy creates the Worker and D1 resource; it is a staging-only deployment and provisions the staging custom domain. Do not run this in the current no-deploy task:

```sh
npx wrangler deploy --env staging
npx wrangler d1 migrations apply sphinx-ico-portal-staging --env staging --remote
npx wrangler d1 migrations list sphinx-ico-portal-staging --env staging --remote
npx wrangler d1 execute sphinx-ico-portal-staging --env staging --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

**Check:** Cloudflare shows Worker `website-staging`, domain `spx-staging.sphinxfnd.org`, and the separately created D1 database. The staging migration list shows all checked-in migrations applied and expected tables exist. Confirm `website-staging` has `PAYMENTS_ENABLED=false` and that the staging Access app enforces MFA.

**Rollback:** set the staging Access policy to deny all, roll `website-staging` back to its previous version (or disable the staging Worker), remove the staging custom domain/route, and preserve or delete only the staging D1 after checking its contents. Never point it at `sphinx-ico-portal`.

Because named-environment `vars` are isolated, configure the staging-only Access values on `website-staging` after its first creation: `ACCESS_ISSUER`, `ACCESS_AUD`, `ACCESS_API_AUD`, and `ACCESS_BOOTSTRAP_AUD`. Use the staging Access issuer/audiences, not production audiences. The staging verifier URL and admin host are already declared in `wrangler.json`. Add `SPIF_VERIFIER_TOKEN` and bootstrap secrets only through the staging secrets workflow; use a distinct staging verifier token and replay DB. `keep_vars: true` retains dashboard variables on future Wrangler deploys. Never use production secrets in staging.

Run a staging verifier with `SPIF_ENVIRONMENT=staging`, `SPIF_SITE_DOMAIN=spx-staging.sphinxfnd.org`, chain ID `7331`, and a staging-only replay store. In USI, launch the staging build/session with those same two environment values. Production verifier and USI configuration use `SPIF_ENVIRONMENT=production` and `SPIF_SITE_DOMAIN=spx.sphinxfnd.org`. The protocol verifier refuses a domain that does not exactly match its allowlisted environment.

**Check:** on staging only, create and sign an ownership challenge, verify it with the staging verifier, and confirm a staging proof sent to the production verifier is rejected. Confirm staging payments remain closed and staging blog/admin actions write only to staging D1.

**Rollback:** disable staging proof verification by removing its verifier URL/token, stop the staging verifier without deleting its replay DB, set the staging Access app to deny all, and roll back/disable only `website-staging`. No production service is changed by this rollback.

## 1. Confirm account, target, and release inputs

From the website repository root:

```sh
npx wrangler whoami
npx wrangler --version
npx wrangler d1 info sphinx-ico-portal
npx wrangler d1 migrations list sphinx-ico-portal --remote
```

**Check:** confirm the authenticated Cloudflare account is the intended account, the database name/ID match [`wrangler.json`](wrangler.json), D1 is not a test database, and identify every unapplied migration. Current checked-in migration files are `0001_portal_auth.sql`, `0002_spif_identity.sql`, and `0003_blog_d1.sql`. Resolve unexpected database state or unknown migrations before continuing.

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

## 3. Configure Cloudflare Access and Worker variables

Create/confirm Cloudflare Access self-hosted applications for both admin hostnames, `spx.sphinxfnd.org` and `sphinxfnd.org`:

| App path | Worker audience variable | Policy |
| --- | --- | --- |
| `/admin*`, `/ico-portal/admin*` | `ACCESS_AUD` | Allow named administrators; require MFA |
| `/api/admin*` | `ACCESS_API_AUD` | Allow named administrators; require MFA |
| `/api/auth/bootstrap-admin` | `ACCESS_BOOTSTRAP_AUD` | Allow only the initial administrator; require MFA |

In **Cloudflare One → Access controls → Applications**, copy each app’s exact Audience (AUD) tag and the team issuer URL. In `wrangler.json`, add these non-secret values under `vars` before uploading the release version:

```json
"ACCESS_ISSUER": "https://<team-name>.cloudflareaccess.com",
"ACCESS_AUD": "<admin-ui-audience>",
"ACCESS_API_AUD": "<admin-api-audience>",
"ACCESS_BOOTSTRAP_AUD": "<bootstrap-audience>",
"APP_ENV": "production",
"SPIF_SITE_DOMAIN": "spx.sphinxfnd.org",
"PAYMENTS_ENABLED": "false",
"SPIF_VERIFIER_URL": "https://<verifier-host>/"
```

Set `APP_ENV` and `SPIF_SITE_DOMAIN` to the production values shown above. Set `PAYMENTS_ENABLED` to `false` for release. Set `SPIF_VERIFIER_URL` only after the production verifier is independently tested; the URL must be HTTPS and point at the production verifier host; the Worker appends `/v1/verify-ownership`. Leave payments closed until an explicitly approved later configuration release sets the value to the exact string `true`.

Keep the existing `FIREBASE_PROJECT_ID`, `BLOG_ADMIN_EMAIL`, `PORTAL_ORIGIN`, and `SPHINX_CHAIN_ID` values. The Access values are identifiers, not secrets. Do not add `workers.dev` or preview hosts to `ADMIN_ACCESS_HOSTS`; the Worker deliberately rejects admin access on those hosts.

**Check:** in Access, verify all three policies require MFA and cover both relevant custom hostnames. Check that no public/bypass policy matches these paths. Check `ACCESS_ISSUER` exactly matches the issuer in Access and that each audience is copied from the corresponding app, not guessed. Access gates must be fully configured before any new Worker version receives traffic.

**Rollback:** restore the prior values in `wrangler.json` and redeploy the previous Worker version using step 9. If Access changes already caused an immediate policy/config deployment, restore the prior Access application policies in Cloudflare One and verify the administrator login path. Changing dashboard variables or secrets can create/deploy Worker versions immediately; for the code release, bundle the variables in Wrangler config and use the staged version flow in step 9.

## 4. Set up the Go SPIF verifier

The portal calls a fixed HTTPS URL with a bearer token; `SPIF_VERIFIER` is not a Worker service binding. The Go service must be behind Cloudflare Tunnel (or equivalent), listen on loopback, use persistent storage for its replay database, and run as a single instance for that replay store. Do not put Cloudflare Access service-token authentication in front of it: the Worker caller currently sends only `Authorization: Bearer …`.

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

Create a private secrets file outside the repository. It is consumed by the staged `versions upload` in step 9; do not run `wrangler secret put` for each value during staging because `secret put` immediately deploys a version. Add `SPIF_VERIFIER_TOKEN` only after the verifier has passed its staging checks; this does not open payments while `PAYMENTS_ENABLED` remains `false`.

```sh
umask 077
printf 'New random one-time bootstrap token (at least 32 random bytes): '
IFS= read -r -s ADMIN_BOOTSTRAP_TOKEN; printf '\n'
export ADMIN_BOOTSTRAP_TOKEN
node -e 'const fs=require("node:fs"); fs.writeFileSync("/private/tmp/website-release-secrets.json", JSON.stringify({BOOTSTRAP_ADMIN_EMAIL:"foundersphinx@gmail.com",ADMIN_BOOTSTRAP_TOKEN:process.env.ADMIN_BOOTSTRAP_TOKEN}), {mode:0o600})'
unset ADMIN_BOOTSTRAP_TOKEN
```

When the verifier is ready, add `SPIF_VERIFIER_TOKEN` as another property in the secrets JSON using the same value configured on the verifier host, and add `SPIF_VERIFIER_URL` to Wrangler `vars`. Keep `PAYMENTS_ENABLED` set to `false`.

Keep the one-time bootstrap token at least 32 random bytes. `SPIF_VERIFIER_TOKEN` is also at least 32 bytes. Payment submissions and approvals stay disabled unless `PAYMENTS_ENABLED` is exactly `true`; the dashboard cannot change this Worker environment value.

Apply every pending migration in order only after the backup and access review:

```sh
npx wrangler d1 migrations apply sphinx-ico-portal --remote
npx wrangler d1 migrations list sphinx-ico-portal --remote
npx wrangler d1 execute sphinx-ico-portal --remote --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','sessions','spif_link_challenges','blog_posts','blog_admins','blog_audit_events') ORDER BY name"
```

**Check:** Wrangler reports each pending migration applied; `migrations list` shows all checked-in migrations applied; the query returns the expected portal and blog tables. `0003_blog_d1.sql` adds `blog_posts`, `blog_admins`, and append-only `blog_audit_events`. Stop if the migration list contains unexpected files or a migration fails.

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
- **Blog primary admin:** the verified Firebase Google identity whose email matches `BLOG_ADMIN_EMAIL` in [`wrangler.json`](wrangler.json), currently `foundersphinx@gmail.com`. Cloudflare Access MFA is required as well. The blog primary can add/revoke delegated blog editors in the Blog Admin **Administrators** tab. The imported Firebase UID must match the signing-in user exactly.

Prepare identity details before deployment, but perform the portal bootstrap only after the canary Worker is live in step 9. The imported Firebase UID/email must match the account that will sign into Blog Admin.

## 9. Upload and gradually deploy the Worker

Before upload, verify `wrangler.json` includes production `APP_ENV`, exact `SPIF_SITE_DOMAIN=spx.sphinxfnd.org`, the exact Access issuer/audiences, `PAYMENTS_ENABLED: "false"`, any tested production verifier URL, and existing Firebase/blog variables. Confirm `PAYMENTS_ENABLED` is not set to `true` for this release. Top-level `keep_vars: true` preserves dashboard-managed variables on deploy; Wrangler preserves secrets. Named environments do not inherit vars or bindings, so staging declares its own complete vars and D1 binding and must be targeted with `--env staging`.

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

In a browser, verify Access MFA, portal login/logout, public blog reads, admin blog page and role checks. Do not create a real payment or claim as a smoke test. Verify `/api/claims` still returns `403`. Check Worker logs/errors and D1 query failures before promoting.

Before promoting, check whether a portal admin already exists:

```sh
npx wrangler d1 execute sphinx-ico-portal --remote --command "SELECT COUNT(*) AS admin_count FROM users WHERE role='admin' AND status='active'"
```

Only if `admin_count` is `0`, complete the one-time bootstrap using a valid Access session cookie. This is a production write:

```sh
umask 077
printf 'Cloudflare Access cookie: '
IFS= read -r -s CF_ACCESS_COOKIE; printf '\n'
printf 'Bootstrap bearer token: '
IFS= read -r -s ADMIN_BOOTSTRAP_TOKEN; printf '\n'
printf 'New portal admin password: '
IFS= read -r -s PORTAL_ADMIN_PASSWORD; printf '\n'
export CF_ACCESS_COOKIE ADMIN_BOOTSTRAP_TOKEN PORTAL_ADMIN_PASSWORD
BOOTSTRAP_BODY="$(node -e 'process.stdout.write(JSON.stringify({password:process.env.PORTAL_ADMIN_PASSWORD}))')"
export BOOTSTRAP_BODY
BOOTSTRAP_CURL_CONFIG="$(mktemp /private/tmp/portal-bootstrap-curl.XXXXXX)"
chmod 600 "$BOOTSTRAP_CURL_CONFIG"
node -e 'const fs=require("node:fs"); const q=s=>JSON.stringify(s); fs.writeFileSync(process.argv[1], `cookie = ${q("CF_Authorization="+process.env.CF_ACCESS_COOKIE)}\nheader = ${q("Authorization: Bearer "+process.env.ADMIN_BOOTSTRAP_TOKEN)}\nheader = ${q("Origin: https://spx.sphinxfnd.org")}\nheader = ${q("X-Portal-Request: 1")}\nheader = ${q("Content-Type: application/json")}\ndata = ${q(process.env.BOOTSTRAP_BODY)}\n`, {mode:0o600})' "$BOOTSTRAP_CURL_CONFIG"
curl --fail-with-body --silent --show-error --config "$BOOTSTRAP_CURL_CONFIG" https://spx.sphinxfnd.org/api/auth/bootstrap-admin
rm -f "$BOOTSTRAP_CURL_CONFIG"
unset CF_ACCESS_COOKIE ADMIN_BOOTSTRAP_TOKEN PORTAL_ADMIN_PASSWORD BOOTSTRAP_BODY
```

**Bootstrap check:** response is `201`; the D1 count is one and the admin email matches `BOOTSTRAP_ADMIN_EMAIL`; that user can sign in. For blog admin, confirm `/api/admin/blog/me` returns the primary role for `foundersphinx@gmail.com`; verify imported editors' Firebase UID/email before granting access.

**Bootstrap rollback:** if the wrong portal account was created, stop and disable it through an authorized admin workflow; use the pre-bootstrap Time Travel checkpoint only if its impact on all D1 writes is accepted. A wrong blog editor is revoked by the primary admin in the UI; do not edit audit rows. Once admin login is verified, remove `ADMIN_BOOTSTRAP_TOKEN` from a new staged secrets JSON file and upload a new Worker version; do not use `wrangler secret delete` during the canary because it deploys immediately.

Promote to 100% only after checks pass:

```sh
npx wrangler versions deploy <NEW_VERSION_ID>@100% --yes
npx wrangler deployments list --json
```

**Check:** new deployment is 100%; required routes still point to `website`; public routes return expected responses; Access blocks anonymous admin/API traffic and admits the configured admin; posts match the approved manifest; claims remain blocked. The local app build includes the App Check Enterprise key, but enforcement is not enabled by this runbook.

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
