import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// The root layout owns <html>, but only the URL knows the locale. Pass it on
// as a request header so the document language matches the page (screen
// readers, hyphenation, search engines and fonts all depend on it).
export function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(/^\/(bn|en)(?=\/|$)/);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-ilm-locale', match ? match[1] : 'bn');
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ['/((?!api|admin|static|media|_next|favicon.ico|og.png|robots.txt|sitemap.xml).*)'],
};
