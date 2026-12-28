import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getDemoLobbyByInviteCode } from '@/lib/demo-data';
import { hasConfiguredSupabaseAdmin } from '@/lib/demo-mode';
import {
  PRIVATE_ACCESS_COOKIE_NAME,
  PRIVATE_ACCESS_MAX_AGE_SECONDS,
  appendPrivateLobbyAccess,
  normalizeInviteCode,
} from '@/lib/invite-access';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

/**
 * Validates an invite code and grants read-only spectator access to a private lobby
 * via an HttpOnly cookie (`sr_private_access`).
 */
export async function POST(request: NextRequest) {
  let rawCode = '';
  try {
    const body = (await request.json()) as { code?: string };
    rawCode = body?.code ?? '';
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 });
  }

  const code = normalizeInviteCode(rawCode);
  if (!code || code.length < 4) {
    return NextResponse.json({ error: 'Código de invitación inválido.' }, { status: 400 });
  }

  let lobbyId: string | null = null;

  const demoLobby = getDemoLobbyByInviteCode(code);
  if (demoLobby) {
    lobbyId = demoLobby.id;
  } else if (hasConfiguredSupabaseAdmin()) {
    const { data, error } = await supabaseAdmin
      .from('lobbies')
      .select('id')
      .eq('invite_code', code)
      .maybeSingle();

    if (error && error.code === '42703') {
      return NextResponse.json(
        { error: 'La base de datos aún no tiene migrados los códigos de invitación.' },
        { status: 503 },
      );
    }

    if (data?.id) {
      lobbyId = data.id;
    }
  }

  if (!lobbyId) {
    return NextResponse.json({ error: 'Código de invitación no encontrado.' }, { status: 404 });
  }

  const existingCookie = request.cookies.get(PRIVATE_ACCESS_COOKIE_NAME)?.value;
  const nextValue = appendPrivateLobbyAccess(existingCookie, lobbyId);

  const isHttps =
    request.nextUrl.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';

  const response = NextResponse.json({ ok: true, lobbyId });
  response.cookies.set({
    name: PRIVATE_ACCESS_COOKIE_NAME,
    value: nextValue,
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: PRIVATE_ACCESS_MAX_AGE_SECONDS,
  });

  return response;
}
