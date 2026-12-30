ALTER TABLE investors
  ADD COLUMN allowed_stage_id TEXT NOT NULL DEFAULT 'public'
  CHECK (allowed_stage_id IN ('angel', 'private', 'public'));
