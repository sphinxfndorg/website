ALTER TABLE users ADD COLUMN firebase_uid TEXT;
CREATE UNIQUE INDEX users_firebase_uid_unique_idx ON users(firebase_uid) WHERE firebase_uid IS NOT NULL;

-- Passwords and one-time invite/reset credentials are now owned by Firebase Auth.
ALTER TABLE users DROP COLUMN password_hash;
DROP TABLE token_links;
