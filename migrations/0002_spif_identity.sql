ALTER TABLE investors ADD COLUMN spif_address TEXT COLLATE NOCASE;
ALTER TABLE investors ADD COLUMN spif_status TEXT NOT NULL DEFAULT 'unverified'
  CHECK (spif_status IN ('unverified', 'verified'));

CREATE UNIQUE INDEX investors_spif_address_unique
  ON investors(spif_address COLLATE NOCASE)
  WHERE spif_address IS NOT NULL;

CREATE TABLE spif_link_challenges (
  id TEXT PRIMARY KEY,
  investor_id TEXT NOT NULL REFERENCES investors(id) ON DELETE CASCADE,
  address TEXT NOT NULL COLLATE NOCASE,
  challenge_text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE INDEX spif_link_challenges_investor_idx
  ON spif_link_challenges(investor_id, created_at DESC);

CREATE INDEX spif_link_challenges_expiry_idx
  ON spif_link_challenges(expires_at);
