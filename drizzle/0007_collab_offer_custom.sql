-- 合作名片：能提供的自填項目（固定標籤沒列到的，例如「天文望遠鏡」）。
ALTER TABLE club_collab_profiles
  ADD COLUMN IF NOT EXISTS offer_custom text[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE club_collab_profiles
  ADD CONSTRAINT club_collab_profiles_offer_custom_max CHECK (cardinality(offer_custom) <= 5);
