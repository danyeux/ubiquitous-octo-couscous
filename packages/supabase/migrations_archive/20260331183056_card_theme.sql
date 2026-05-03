-- 016: Add card_theme customization to loyalty programs
-- Allows businesses to customize card appearance (colors, stamp icon)

ALTER TABLE public.loyalty_programs
ADD COLUMN IF NOT EXISTS card_theme jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.loyalty_programs
ADD CONSTRAINT chk_card_theme_valid CHECK (jsonb_typeof(card_theme) = 'object');
