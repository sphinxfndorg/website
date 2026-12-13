# Legacy Firestore Blog Security Specification (Superseded)

This Phase 0 specification described a former design where the browser wrote blog posts and administrator records directly to Firestore. That design is retired. Do not use the Firestore collections, role rules, or test cases below as the current blog authorization model.

The current CMS stores blog posts, administrator UID allowlist rows, and audit events in Cloudflare D1. Browser writes go through the website Worker at `/api/admin/blog`; the Worker verifies Firebase Google identity, active Firebase account status, recent authentication, D1 role, TOTP session, CSRF/origin, input validation, and HTML sanitization. The first primary blog editor is bootstrapped through an expiring one-time token bound to the configured Firebase UID; delegated editors are added by the primary editor.

Firestore remains only for legacy published-post reads during migration. The current [`firestore.rules`](firestore.rules) permits reads of published legacy posts and denies every write and all other reads. Verify the rules with `npm run test:firestore-rules --prefix main` before any rules deployment. For current security requirements and operational steps, see the repository [SECURITY.md](../SECURITY.md) and [RELEASE_RUNBOOK.md](../RELEASE_RUNBOOK.md).
