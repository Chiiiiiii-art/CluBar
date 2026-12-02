-- 校內行政流程：同校社團共用的流程清單、各社每學期完成標記、跑完當下留下的卡點。
-- 根因分析見 docs/competition/root-cause-5whys-2026-12.md §2。

CREATE TABLE IF NOT EXISTS campus_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
  phase text NOT NULL CHECK (phase IN ('start', 'mid', 'end')),
  sort_order integer NOT NULL DEFAULT 100,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 60),
  office text NOT NULL DEFAULT '' CHECK (char_length(office) <= 60),
  url text CHECK (url IS NULL OR char_length(url) <= 500),
  how_to text NOT NULL DEFAULT '' CHECK (char_length(how_to) <= 1200),
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_campus_procedure_title UNIQUE (university_id, title)
);
CREATE INDEX IF NOT EXISTS idx_campus_procedures_univ ON campus_procedures (university_id, phase, sort_order);

CREATE TABLE IF NOT EXISTS club_procedure_progress (
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  procedure_id uuid NOT NULL REFERENCES campus_procedures(id) ON DELETE CASCADE,
  academic_year integer NOT NULL,
  term smallint NOT NULL CHECK (term IN (1, 2)),
  done_by uuid NOT NULL REFERENCES users(id),
  done_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, procedure_id, academic_year, term)
);

CREATE TABLE IF NOT EXISTS campus_procedure_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  procedure_id uuid NOT NULL REFERENCES campus_procedures(id) ON DELETE CASCADE,
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_procedure_tips_proc ON campus_procedure_tips (procedure_id, created_at DESC);
