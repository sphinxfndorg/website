# Sphinx Admin Blog Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Any unmatched path is denied (`allow read, write: if false`).
2. **Verified Admin Gate**: Only authenticated users with `request.auth.token.email_verified == true` who are either the bootstrapped administrator (`foundersphinx@gmail.com`) or present in `/admins/{request.auth.uid}` can create, update, delete, or read draft `/posts/{postId}` documents.
3. **Draft Confidentiality**: Unauthenticated visitors and non-admin signed-in users can ONLY `get` or `list` `/posts/{postId}` documents where `resource.data.status == 'published'`. Attempting to `get` a draft or run an unfiltered `list` query without `where('status', '==', 'published')` MUST return `PERMISSION_DENIED`.
4. **Immutable Ownership & Timestamps**: `authorUid`, `slug`, and `createdAt` on `/posts/{postId}` MUST match `request.auth.uid`, `postId`, and `request.time` at creation and MUST remain unchanged on update. `updatedAt` MUST equal `request.time` on every write.
5. **PII Isolation & Non-Escalation**: `/admins/{adminUid}` contains administrator email addresses; only the bootstrapped super-admin or the specific `adminUid` owner may `get` it, only the bootstrapped super-admin may `list`, `create`, or `delete` it, and no user may self-escalate into `/admins`.
6. **Strict Key & Size Boundaries**: No extra/ghost fields are accepted (`hasOnly`), and every string field is strictly bounded in length and format.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Create**: Anonymous client creates `/posts/test-post` -> DENIED (`!isAdmin()`).
2. **Non-Admin Signed-In Create**: Regular verified Google user (not in `/admins`) creates `/posts/test-post` -> DENIED (`!isAdmin()`).
3. **Unverified Admin Email Spoof**: Token with `email: 'foundersphinx@gmail.com'` and `email_verified: false` -> DENIED (`email_verified == true` enforced).
4. **Draft Read by Public**: Public visitor calls `getDoc(doc(db, 'posts', 'secret-draft'))` where `status == 'draft'` -> DENIED.
5. **Unfiltered Public List Query**: Public visitor calls `getDocs(collection(db, 'posts'))` without `where('status', '==', 'published')` -> DENIED (`resource.data.status == 'published'` fails on list).
6. **Ghost Field ("Shadow Update")**: Admin creates or updates `/posts/valid-slug` with extra field `{ isFeatured: true }` -> DENIED (`hasOnly` rejects ghost key).
7. **Slug/ID Mismatch**: Admin creates `/posts/slug-a` with `data.slug: 'slug-b'` -> DENIED (`data.slug == postId`).
8. **Author UID Spoofing**: Admin creates `/posts/valid-slug` with `authorUid: 'other_uid'` -> DENIED (`data.authorUid == request.auth.uid`).
9. **Immutable Field Mutation**: Admin updates `/posts/valid-slug` changing `authorUid`, `slug`, or `createdAt` -> DENIED.
10. **Forged Client Timestamp**: Admin creates/updates `/posts/valid-slug` with backdated `createdAt` or `updatedAt != request.time` -> DENIED.
11. **Oversized Payload / ID Poisoning**: Admin creates `/posts/` with 200-char ID or 100KB `content` string -> DENIED (`isValidSlugId` and `content.size() <= 40000`).
12. **Self-Admin Privilege Escalation**: Non-super-admin attempts `setDoc(doc(db, 'admins', myUid), ...)` -> DENIED (`isBootstrappedAdmin()` required).
