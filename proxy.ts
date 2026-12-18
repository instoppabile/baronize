import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
export function proxy(request:NextRequest){
  const ua = request.headers.get('user-agent') || '';
  if (request.nextUrl.pathname === '/' && request.method === 'GET' &&
      /\bTizen[ /](?:2\.4|3\.0|4\.0)\b/i.test(ua) &&
      /smart[ -]?tv|samsung|smartHub/i.test(ua)) {
    const target = request.nextUrl.clone();
    target.pathname = '/legacy';
    target.search = '';
    const redirect = NextResponse.redirect(target, 307);
    redirect.headers.set('Cache-Control', 'private, no-store');
    redirect.headers.set('Vary', 'User-Agent');
    return redirect;
  }
  const nonce=randomBytes(16).toString('base64');
  const legacy = request.nextUrl.pathname === '/legacy';
  const policy=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}`,"style-src 'self' 'unsafe-inline'","img-src 'self' data:","font-src 'self'","connect-src 'self'"+(process.env.NODE_ENV==='development'?' ws:':''),"media-src 'self' blob:","worker-src 'self' blob:",legacy ? "frame-src https://www.youtube-nocookie.com https://www.youtube.com" : "frame-src https://www.youtube-nocookie.com" ,"frame-ancestors 'none'","object-src 'none'","base-uri 'self'",legacy ? "form-action 'self' https://www.youtube.com" : "form-action 'self'" ].join('; ');
  const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',policy);
  const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',policy);response.headers.set('Cache-Control','private, no-store, max-age=0');return response;
}
export const config={matcher:['/((?!api/|_next/static|_next/image|favicon.ico).*)']};
