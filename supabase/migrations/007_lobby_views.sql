-- ==========================================
-- 007: Lobby views counter & safe atomic RPC
-- ==========================================
-- Adds lobbies.views_count for "Más visitadas" discovery sorting and
-- exposes a SECURITY DEFINER RPC executed server-side so public visitors
-- never need direct UPDATE RLS privileges on public.lobbies.
-- ==========================================

BEGIN;

ALTER TABLE public.lobbies
  ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_lobbies_views_count
  ON public.lobbies (views_count DESC);

CREATE OR REPLACE FUNCTION public.increment_lobby_views(target_lobby_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.lobbies
  SET views_count = COALESCE(views_count, 0) + 1
  WHERE id = target_lobby_id
  RETURNING views_count;
$$;

REVOKE ALL ON FUNCTION public.increment_lobby_views(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_lobby_views(uuid) TO service_role;

COMMIT;
