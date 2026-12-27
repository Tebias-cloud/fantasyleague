import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getDemoLobbyById, isDemoLobbyId } from '@/lib/demo-data';
import { hasConfiguredSupabaseAdmin } from '@/lib/demo-mode';
import {
  VIEW_COOKIE_MAX_AGE_SECONDS,
  VIEW_COOKIE_NAME,
  evaluateLobbyViewDedup,
  incrementDemoLobbyViews,
} from '@/lib/lobby-views';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const lobbyId = (id || '').trim();

  if (!lobbyId || lobbyId.length > 64) {
    return NextResponse.json({ counted: false }, { status: 400 });
  }

  const isDemo = isDemoLobbyId(lobbyId);
  if (!isDemo && !UUID_REGEX.test(lobbyId)) {
    return NextResponse.json({ counted: false }, { status: 404 });
  }

  const rawCookie = request.cookies.get(VIEW_COOKIE_NAME)?.value;
  const { shouldCount, nextCookieValue } = evaluateLobbyViewDedup(rawCookie, lobbyId);

  if (!shouldCount) {
    return NextResponse.json({ counted: false });
  }

  let viewsCount: number | null = null;

  if (isDemo) {
    const baseLobby = getDemoLobbyById(lobbyId);
    if (!baseLobby) {
      return NextResponse.json({ counted: false }, { status: 404 });
    }
    incrementDemoLobbyViews(lobbyId);
    const updated = getDemoLobbyById(lobbyId);
    viewsCount = updated?.views_count ?? baseLobby.views_count + 1;
  } else if (hasConfiguredSupabaseAdmin()) {
    try {
      const { data, error } = await supabaseAdmin.rpc('increment_lobby_views', {
        target_lobby_id: lobbyId,
      });

      if (!error && typeof data === 'number') {
        viewsCount = data;
      } else if (error && error.code !== '42883' && error.code !== '42703') {
        // Fallback if RPC isn't deployed yet but column exists
        const { data: current } = await supabaseAdmin
          .from('lobbies')
          .select('views_count')
          .eq('id', lobbyId)
          .maybeSingle();

        if (current && typeof current.views_count === 'number') {
          const next = current.views_count + 1;
          await supabaseAdmin
            .from('lobbies')
            .update({ views_count: next })
            .eq('id', lobbyId);
          viewsCount = next;
        }
      }
    } catch {
      // Silent fallback if DB column/RPC is not yet migrated
    }
  }

  const response = NextResponse.json({
    counted: true,
    views_count: viewsCount,
  });

  const isHttps =
    request.nextUrl.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';

  response.cookies.set({
    name: VIEW_COOKIE_NAME,
    value: nextCookieValue,
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: VIEW_COOKIE_MAX_AGE_SECONDS,
  });

  return response;
}
