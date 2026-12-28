import { NextRequest, NextResponse } from 'next/server';
import { LANG_COOKIE_NAME, normalizeLocale } from '@/lib/i18n';

export async function POST(request: NextRequest) {
  let rawLocale: string | null = null;
  try {
    const body = (await request.json()) as { locale?: string };
    rawLocale = body?.locale ?? null;
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const locale = normalizeLocale(rawLocale);
  if (!locale) {
    return NextResponse.json({ error: 'Unsupported locale' }, { status: 400 });
  }

  const isHttps =
    request.nextUrl.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';

  const response = NextResponse.json({ ok: true, locale });
  response.cookies.set({
    name: LANG_COOKIE_NAME,
    value: locale,
    httpOnly: false,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  });

  return response;
}
