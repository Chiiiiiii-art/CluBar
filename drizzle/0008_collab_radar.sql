-- 跨校合辦雷達（雙面向側寫向量＋快取配對＋opt-out 開關）

ALTER TABLE club_collab_profiles
  ADD COLUMN IF NOT EXISTS radar_opt_out BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS club_radar_profiles (
  club_id          UUID PRIMARY KEY REFERENCES clubs(id) ON DELETE CASCADE,
  theme_summary    TEXT NOT NULL DEFAULT '',
  skill_summary    TEXT NOT NULL DEFAULT '',
  potential_needs  TEXT[] NOT NULL DEFAULT '{}'::text[],
  theme_embedding  vector(1536),
  skill_embedding  vector(1536),
  evidence_refs    JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_hash      TEXT NOT NULL,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_radar_theme_hnsw
  ON club_radar_profiles USING hnsw (theme_embedding vector_cosine_ops)
  WHERE theme_embedding IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_radar_skill_hnsw
  ON club_radar_profiles USING hnsw (skill_embedding vector_cosine_ops)
  WHERE skill_embedding IS NOT NULL;

CREATE TABLE IF NOT EXISTS collab_radar_matches (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  for_club_id         UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  target_club_id      UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  match_mode          TEXT NOT NULL CHECK (match_mode IN ('skill_complement', 'theme_overlap')),
  idea_title          TEXT NOT NULL,
  idea_pitch          TEXT NOT NULL,
  why_text            TEXT NOT NULL,
  suggested_need_tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  evidence_self       JSONB NOT NULL,
  evidence_target     JSONB NOT NULL,
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'interested', 'dismissed')),
  proposal_id         UUID REFERENCES collab_proposals(id) ON DELETE SET NULL,
  dismissed_at        TIMESTAMPTZ,
  expires_at          TIMESTAMPTZ NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (for_club_id <> target_club_id)
);

CREATE INDEX IF NOT EXISTS idx_radar_matches_for_club
  ON collab_radar_matches(for_club_id, status, expires_at DESC);
