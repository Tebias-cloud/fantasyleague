-- ==========================================
-- 008: Lobby visibility & invite link system
-- ==========================================
-- Adds visibility ('public' | 'unlisted' | 'private'), short unique invite_code
-- for /join/[code], and invites_open toggle for lobby owners.
-- Safe and idempotent on existing databases.
-- ==========================================

BEGIN;

ALTER TABLE public.lobbies
  ADD COLUMN IF NOT EXISTS visibility VARCHAR(16) NOT NULL DEFAULT 'public';

ALTER TABLE public.lobbies
  ADD COLUMN IF NOT EXISTS invite_code VARCHAR(16);

ALTER TABLE public.lobbies
  ADD COLUMN IF NOT EXISTS invites_open BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.lobbies'::regclass
      AND conname = 'chk_lobbies_visibility'
  ) THEN
    ALTER TABLE public.lobbies
      ADD CONSTRAINT chk_lobbies_visibility
      CHECK (visibility IN ('public', 'unlisted', 'private'));
  END IF;
END $$;

-- Backfill unique 8-char invite codes for any existing lobbies that don't have one yet
UPDATE public.lobbies
SET invite_code = substring(md5(id::text || '-' || random()::text) from 1 for 8)
WHERE invite_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_lobbies_invite_code
  ON public.lobbies (invite_code)
  WHERE invite_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_lobbies_visibility_views
  ON public.lobbies (visibility, views_count DESC);

COMMIT;
