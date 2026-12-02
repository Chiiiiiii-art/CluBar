-- 不是每個社團都要跑每個流程（例如沒有創意社群的社團不用申請微課程）：允許標記「這學期本社不用跑」。
ALTER TABLE club_procedure_progress
  ADD COLUMN IF NOT EXISTS skipped boolean NOT NULL DEFAULT false;
