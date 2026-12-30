import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server.js';
import { isLocale } from './lib/locale.ts';
import { browserSearchKey } from './lib/youtube-search-config.ts';
import { videoSearchOrigin } from './lib/youtube-search-common.ts';
import { analyticsId, analyticsOrigins, analyticsPage } from './lib/analytics.ts';
export function proxy(request:NextRequest){
  const ua = request.headers.get('user-agent') || '';
  const pathname = request.nextUrl.pathname;
  const locale = pathname.slice(1);
  const tv = /hbb-tv|nettv|inettv|android[ _-]+tv|mi[ _-]?box|nvidia shield|freebox|opera presto tv|smart[\s_-]*tv|\btv\b|tizen|web[0o]s|netcast|hbbtv|googletv|androidtv|appletv|roku|\baft[a-z0-9]+\b|firetv|crkey|chromecast|viera|bravia|aquos|vidaa|ce-html|dunehd|set[ _-]?top|\bstb\b|xbox|playstation|nintendo|\bott\b|opera tv|maple|tv safari|samsungbrowser.*tv/i.test(ua);
  const personal = /windows nt|macintosh|iphone|ipad|ipod|windows phone|cros |x11.*linux|linux (x86_64|i686)|android.*(mobile|tablet|sm-t|sm-x|pad)|kindle|silk\/|tablet/i.test(ua);
  const browser = /chrome\/|chromium\/|firefox\/|safari\/|crios\/|fxios\/|edg\w*\/|trident\/|opr\//i.test(ua);
  const androidTablet = /android/i.test(ua) && /chrome\/|firefox\//i.test(ua);
  if ((pathname === '/' || isLocale(locale)) && request.method === 'GET' &&
      (tv || !browser || !(personal || androidTablet))) {
    const target = request.nextUrl.clone();
    target.pathname = '/legacy';
    if (isLocale(locale)) target.searchParams.set('lang', locale);
    const redirect = NextResponse.redirect(target, 307);
    redirect.headers.set('Cache-Control', 'private, no-store');
    redirect.headers.set('Vary', 'User-Agent');
    return redirect;
  }
  const nonce=randomBytes(16).toString('base64');
  const tizen = pathname === '/tizen-player';
  const tvPlayer = tizen || pathname === '/legacy';
  const videoPage = tvPlayer || pathname === '/' || isLocale(locale);
  // The simulator nests the local widget inside its NW.js extension frame.
  const ancestors = tizen ? 'frame-ancestors file: chrome-extension:' : "frame-ancestors 'none'";
  const analytics = Boolean(analyticsId() && analyticsPage(pathname));
  const analyticsSources = analytics ? analyticsOrigins : '';
  const searchSource = (tvPlayer || isLocale(locale)) && browserSearchKey() ? ' ' + videoSearchOrigin : '';
  const policy=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${tvPlayer ? "'self' https://www.youtube.com https://s.ytimg.com" : ''}${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}${analytics?' https://www.googletagmanager.com':''}`,"style-src 'self' 'unsafe-inline'",(videoPage ? "img-src 'self' data: https://i.ytimg.com" : "img-src 'self' data:")+analyticsSources,"font-src 'self'","connect-src 'self'"+analyticsSources+searchSource+(process.env.NODE_ENV==='development'?' ws:':''),"media-src 'self' blob:","worker-src 'self' blob:","frame-src https://www.youtube-nocookie.com" ,ancestors,"object-src 'none'","base-uri 'self'",(pathname === '/tips' ? "form-action 'self' https://www.paypal.com" : "form-action 'self'") ].join('; ');
  const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',policy);
  headers.set('x-baronize-locale', isLocale(locale) ? locale : 'it');
  headers.delete('x-baronize-analytics-path');
  if (analytics) headers.set('x-baronize-analytics-path', pathname);
  const response=NextResponse.next({request:{headers}});
  response.headers.set('Content-Security-Policy',policy);
  if (pathname === '/' || isLocale(locale)) response.headers.append('Vary','User-Agent');
  response.headers.set('Cache-Control','private, no-store, max-age=0');
  return response;
}
export const config={matcher:['/((?!api/|_next/static|_next/image|favicon.ico).*)']};
