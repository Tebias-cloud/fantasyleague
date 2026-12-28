import { cookies, headers } from 'next/headers';
import { LANG_COOKIE_NAME, resolveLocale, type Locale } from '@/lib/i18n';

export async function getServerLocale(): Promise<Locale> {
  try {
    const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
    const cookieVal = cookieStore.get(LANG_COOKIE_NAME)?.value;
    const acceptLang = headerStore.get('accept-language');
    return resolveLocale(cookieVal, acceptLang);
  } catch {
    return 'es';
  }
}
