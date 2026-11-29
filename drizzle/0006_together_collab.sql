-- 一起聚「合作媒合」(docs/clubar-srs-together-collab.md). Additive only; together_jams.needed_roles is kept.
-- Tag ids are slugs from src/lib/collab.ts (COLLAB_TAGS); the fixed list lives in code, not in a table.
-- Rollback: DROP TABLE collab_reviews, collab_push_log, collab_intro_requests, club_relations,
--   collab_proposals, collab_needs, club_collab_profiles, platform_flags;
--   DROP TYPE collab_proposal_status, collab_visibility;
--   ALTER TABLE users DROP COLUMN allow_intro_requests;
--   ALTER TABLE co_club_links DROP COLUMN case_hidden_at, DROP COLUMN review_invited_at;
--   (enum values on co_club_target_type / report_target_type stay)

ALTER TYPE co_club_target_type ADD VALUE IF NOT EXISTS 'together_item';
ALTER TYPE co_club_target_type ADD VALUE IF NOT EXISTS 'together_jam';
ALTER TYPE report_target_type ADD VALUE IF NOT EXISTS 'collab_proposal';

DO $$ BEGIN
  CREATE TYPE collab_visibility AS ENUM ('officers_only', 'public');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE collab_proposal_status AS ENUM
    ('pending', 'interested', 'declined', 'expired', 'realized', 'withdrawn', 'removed_by_admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE users ADD COLUMN IF NOT EXISTS allow_intro_requests boolean NOT NULL DEFAULT false;
ALTER TABLE co_club_links ADD COLUMN IF NOT EXISTS case_hidden_at timestamptz;
ALTER TABLE co_club_links ADD COLUMN IF NOT EXISTS review_invited_at timestamptz;

CREATE TABLE IF NOT EXISTS platform_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS club_collab_profiles (
  club_id uuid PRIMARY KEY REFERENCES clubs(id) ON DELETE CASCADE,
  is_open boolean NOT NULL DEFAULT false,
  visibility collab_visibility NOT NULL DEFAULT 'officers_only',
  offer_tags text[] NOT NULL DEFAULT '{}',
  seek_tags text[] NOT NULL DEFAULT '{}',
  formats text[] NOT NULL DEFAULT '{}',
  available_from date,
  available_until date,
  pitch text NOT NULL DEFAULT '',
  showcase_refs jsonb NOT NULL DEFAULT '[]',
  push_enabled boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_collab_offer_max CHECK (cardinality(offer_tags) <= 8),
  CONSTRAINT chk_collab_seek_max CHECK (cardinality(seek_tags) <= 8),
  CONSTRAINT chk_collab_pitch_len CHECK (char_length(pitch) <= 80),
  CONSTRAINT chk_collab_period CHECK (available_from IS NULL OR available_until IS NULL OR available_from <= available_until)
);
CREATE INDEX IF NOT EXISTS idx_collab_profiles_offer ON club_collab_profiles USING gin (offer_tags) WHERE is_open;

CREATE TABLE IF NOT EXISTS collab_needs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  note text NOT NULL DEFAULT '',
  created_by uuid REFERENCES users(id),
  waiting_since timestamptz,
  waiting_notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_collab_need_target UNIQUE (target_type, target_id),
  CONSTRAINT chk_collab_need_type CHECK (target_type IN ('event', 'together_jam')),
  CONSTRAINT chk_collab_need_tags CHECK (cardinality(tags) <= 5),
  -- note may hold migrated free-text roles, so it is longer than the 80-char form limit
  CONSTRAINT chk_collab_need_note CHECK (char_length(note) <= 400)
);

CREATE TABLE IF NOT EXISTS collab_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  to_club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  kind text NOT NULL,
  batch_id uuid,
  what text NOT NULL,
  need_tags text[] NOT NULL DEFAULT '{}',
  planned_period text,
  ref_type text,
  ref_id uuid,
  status collab_proposal_status NOT NULL DEFAULT 'pending',
  sent_by uuid NOT NULL REFERENCES users(id),
  responded_by uuid REFERENCES users(id),
  responded_at timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_collab_proposal_kind CHECK (kind IN ('proposal', 'open_call')),
  CONSTRAINT chk_collab_proposal_what CHECK (char_length(what) <= 200),
  CONSTRAINT chk_collab_proposal_distinct CHECK (from_club_id <> to_club_id),
  CONSTRAINT chk_collab_proposal_ref CHECK (ref_type IS NULL OR ref_type IN ('event', 'together_jam'))
);
CREATE INDEX IF NOT EXISTS idx_collab_proposals_to ON collab_proposals (to_club_id, status);
CREATE INDEX IF NOT EXISTS idx_collab_proposals_from ON collab_proposals (from_club_id, created_at);

CREATE TABLE IF NOT EXISTS club_relations (
  club_a_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  club_b_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  collab_count integer NOT NULL DEFAULT 0,
  last_collab_at timestamptz,
  last_target_type text,
  last_target_id uuid,
  contact_role_a text,
  contact_role_b text,
  PRIMARY KEY (club_a_id, club_b_id),
  CONSTRAINT chk_club_relation_order CHECK (club_a_id < club_b_id)
);

CREATE TABLE IF NOT EXISTS collab_intro_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  to_club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  member_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_collab_intro_note CHECK (char_length(note) <= 100)
);
CREATE INDEX IF NOT EXISTS idx_collab_intro_requester ON collab_intro_requests (requester_user_id, created_at);

CREATE TABLE IF NOT EXISTS collab_push_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  need_id uuid NOT NULL REFERENCES collab_needs(id) ON DELETE CASCADE,
  reason text NOT NULL,
  link_url text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_collab_push_need UNIQUE (to_club_id, need_id)
);
CREATE INDEX IF NOT EXISTS idx_collab_push_to ON collab_push_log (to_club_id, created_at);

CREATE TABLE IF NOT EXISTS collab_reviews (
  link_id uuid NOT NULL REFERENCES co_club_links(id) ON DELETE CASCADE,
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (link_id, club_id),
  CONSTRAINT chk_collab_review_len CHECK (char_length(body) BETWEEN 1 AND 200)
);

-- SRS-COL-011: move free-text jam roles into collab_needs. Recognised roles become tags;
-- every original value is also kept verbatim in note so nothing is lost.
INSERT INTO collab_needs (club_id, target_type, target_id, tags, note, created_by)
SELECT j.host_club_id, 'together_jam', j.id,
  COALESCE((
    SELECT (array_agg(DISTINCT m.slug))[1:5]
    FROM unnest(j.needed_roles) AS r(role)
    JOIN (VALUES
      ('攝影', 'photography'), ('相機', 'photography'),
      ('視覺', 'design'), ('設計', 'design'), ('海報', 'design'),
      ('美術', 'art'), ('插畫', 'art'), ('繪', 'art'),
      ('配樂', 'music'), ('音效', 'music'), ('音樂', 'music'), ('作曲', 'music'),
      ('程式', 'programming'), ('Unity', 'programming'), ('Godot', 'programming'), ('工程', 'programming'),
      ('剪輯', 'video_editing'), ('影片', 'video_editing'), ('影像', 'video_editing'),
      ('主持', 'hosting'), ('文案', 'writing'), ('企劃', 'writing'), ('翻譯', 'translation'),
      ('表演', 'performance'), ('演出', 'performance'), ('舞', 'performance'),
      ('場地', 'venue'), ('音響', 'sound_gear'), ('講師', 'lecturer'), ('評審', 'judge'),
      ('志工', 'volunteers'), ('人力', 'staff'), ('場控', 'staff'), ('工作人員', 'staff'),
      ('宣傳', 'promotion'), ('觀眾', 'audience'), ('贊助', 'sponsor_contact')
    ) AS m(keyword, slug) ON position(lower(m.keyword) IN lower(r.role)) > 0
  ), '{}'),
  CASE WHEN cardinality(j.needed_roles) > 0
    THEN left('原本徵求：' || array_to_string(j.needed_roles, '、'), 400)
    ELSE '' END,
  j.created_by
FROM together_jams j
WHERE cardinality(j.needed_roles) > 0
ON CONFLICT (target_type, target_id) DO NOTHING;
