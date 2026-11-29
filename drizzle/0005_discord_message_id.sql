-- Remember the Discord message an event was posted as, so a time/place change edits it in place.
-- Rollback: ALTER TABLE club_events DROP COLUMN discord_message_id;
ALTER TABLE club_events ADD COLUMN IF NOT EXISTS discord_message_id text;
