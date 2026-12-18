import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { isLocale } from './lib/locale';
import { analyticsId, analyticsOrigins, analyticsPage } from './lib/analytics';
export function proxy(request:NextRequest){
  const ua = request.headers.get('user-agent') || '';
  const pathname = request.nextUrl.pathname;
  const locale = pathname.slice(1);
  if ((pathname === '/' || isLocale(locale)) && request.method === 'GET' &&
      /\bTizen[ /](?:2\.4|3\.0|4\.0)\b/i.test(ua) &&
      /smart[ -]?tv|samsung|smartHub/i.test(ua)) {
    const target = request.nextUrl.clone();
    target.pathname = '/legacy';
    target.search = '';
    if (isLocale(locale)) target.searchParams.set('lang', locale);
    const redirect = NextResponse.redirect(target, 307);
    redirect.headers.set('Cache-Control', 'private, no-store');
    redirect.headers.set('Vary', 'User-Agent');
    return redirect;
  }
  const nonce=randomBytes(16).toString('base64');
  const videoPage = pathname === '/legacy' || pathname === '/' || isLocale(locale);
  const analytics = Boolean(analyticsId() && analyticsPage(pathname));
  const analyticsSources = analytics ? analyticsOrigins : '';
  const policy=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}${analytics?' https://www.googletagmanager.com':''}`,"style-src 'self' 'unsafe-inline'",(videoPage ? "img-src 'self' data: https://i.ytimg.com" : "img-src 'self' data:")+analyticsSources,"font-src 'self'","connect-src 'self'"+analyticsSources+(process.env.NODE_ENV==='development'?' ws:':''),"media-src 'self' blob:","worker-src 'self' blob:","frame-src https://www.youtube-nocookie.com" ,"frame-ancestors 'none'","object-src 'none'","base-uri 'self'",(pathname === '/tips' ? "form-action 'self' https://www.paypal.com" : "form-action 'self'") ].join('; ');
  const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',policy);
  headers.set('x-baronize-locale', isLocale(locale) ? locale : 'it');
  headers.delete('x-baronize-analytics-path');
  if (analytics) headers.set('x-baronize-analytics-path', pathname);
  const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',policy);response.headers.set('Cache-Control','private, no-store, max-age=0');return response;
}
export const config={matcher:['/((?!api/|_next/static|_next/image|favicon.ico).*)']};
