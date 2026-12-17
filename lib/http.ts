import { cookies } from 'next/headers';
import { store } from './store.ts';
import { digest } from './security.ts';

export const COOKIE=process.env.NODE_ENV==='production'?'__Host-baronize':'baronize';
export const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/',maxAge:12*3600};
export const privateHeaders={'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export function json(data:unknown,status=200) {return Response.json(data,{status,headers:privateHeaders});}
export async function auth() {const db=await store();const raw=(await cookies()).get(COOKIE)?.value;const session=raw?db.getSession(digest(raw)):null;return {db,session,account:session?db.accounts.get(session.username)!:null};}
export function sameOrigin(request:Request) {return request.headers.get('origin')===process.env.APP_ORIGIN && !['cross-site','none'].includes(request.headers.get('sec-fetch-site')??'');}
export async function body(request:Request):Promise<Record<string,unknown>> {
  if(!request.headers.get('content-type')?.startsWith('application/json'))throw Error();
  if(Number(request.headers.get('content-length')??0)>4096)throw Error();
  const reader=request.body?.getReader();if(!reader)throw Error();let size=0;const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096)throw Error();chunks.push(value);}const result=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!result||Array.isArray(result)||typeof result!=='object')throw Error();return result;}finally{await reader.cancel().catch(()=>{});}
}
export function text(value:unknown,max=128):value is string {return typeof value==='string'&&value.length<=max;}
