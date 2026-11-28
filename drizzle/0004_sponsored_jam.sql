-- Sponsored cross-school Jam (docs/superpowers/plans/2026-11-29-sponsored-jam-and-school-console.md, Part A). Additive only.
-- Sponsors never get accounts: officers export only participants who opted in for that jam.
-- Rollback: DROP TABLE jam_entries; DROP TABLE jam_participants;
--   ALTER TABLE together_jams DROP COLUMN brief_md, DROP COLUMN starts_at, DROP COLUMN sponsor_name,
--   DROP COLUMN sponsor_url, DROP COLUMN prize_note; (enum values jam_join / jam_entry_submit stay)
ALTER TABLE together_jams ADD COLUMN IF NOT EXISTS brief_md text NOT NULL DEFAULT '';
ALTER TABLE together_jams ADD COLUMN IF NOT EXISTS starts_at timestamptz;
ALTER TABLE together_jams ADD COLUMN IF NOT EXISTS sponsor_name text;
ALTER TABLE together_jams ADD COLUMN IF NOT EXISTS sponsor_url text;
ALTER TABLE together_jams ADD COLUMN IF NOT EXISTS prize_note text;

CREATE TABLE IF NOT EXISTS jam_participants (
  jam_id uuid NOT NULL REFERENCES together_jams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_name text,
  share_with_sponsor boolean NOT NULL DEFAULT false,
  consent_at timestamptz,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (jam_id, user_id),
  CONSTRAINT chk_jam_consent CHECK (share_with_sponsor = false OR consent_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS jam_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jam_id uuid NOT NULL REFERENCES together_jams(id) ON DELETE CASCADE,
  submitter_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_name text,
  title text NOT NULL,
  work_url text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_jam_entry_submitter UNIQUE (jam_id, submitter_user_id),
  CONSTRAINT chk_jam_entry_status CHECK (status IN ('published', 'removed_by_admin'))
);

ALTER TYPE analytics_event_type ADD VALUE IF NOT EXISTS 'jam_join';
ALTER TYPE analytics_event_type ADD VALUE IF NOT EXISTS 'jam_entry_submit';
