import { cookies } from 'next/headers';
import { auth, body, COOKIE, cookieOptions, json, sameOrigin, text } from '../../../../lib/http.ts';
import { validUsername, PASSWORD_HELP } from '../../../../lib/security.ts';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{action:string}>}) {
  try{if((await params).action!=='me')return json({error:'Non trovato'},404);const {session,account}=await auth();if(!session)return json({error:'Accedi per continuare'},401);return json({username:account!.username,role:account!.role,csrf:session.csrf});}catch{return json({error:'Configurazione server non disponibile'},503);}
}
export async function POST(request:Request,{params}:{params:Promise<{action:string}>}) {
  if(!sameOrigin(request))return json({error:'Richiesta non consentita'},403);
  try {
    const action=(await params).action;const {db,session}=await auth();
    if(action==='logout') {if(!session||request.headers.get('x-csrf-token')!==session.csrf)return json({error:'Accesso negato'},403);db.revoke(session.id);(await cookies()).set(COOKIE,'',{...cookieOptions,maxAge:0});return json({ok:true});}
    const data=await body(request);
    if(action==='login') {
      if(!validUsername(data.username)||!text(data.password))return json({error:'Credenziali non valide o accesso temporaneamente limitato'},401);
      const result=await db.login(data.username,data.password);if(!result)return json({error:'Credenziali non valide o accesso temporaneamente limitato'},401);
      if(session)db.revoke(session.id);(await cookies()).set(COOKIE,result.raw,cookieOptions);return json({ok:true});
    }
    if(action==='activate') {
      if(!validUsername(data.username)||!text(data.code,64)||!text(data.password)||!await db.activate(data.username,data.code,data.password))return json({error:`Codice non valido, scaduto o password non sicura. ${PASSWORD_HELP}`},400);
      return json({ok:true});
    }
    if(action==='password') {
      if(!session||request.headers.get('x-csrf-token')!==session.csrf)return json({error:'Accesso negato'},403);
      if(!text(data.current)||!text(data.password)||!await db.changePassword(session,data.current,data.password))return json({error:`Cambio non riuscito. Verifica la password attuale. ${PASSWORD_HELP}`},400);
      (await cookies()).set(COOKIE,'',{...cookieOptions,maxAge:0});return json({ok:true});
    }
    return json({error:'Non trovato'},404);
  }catch{return json({error:'Operazione non disponibile. Riprova tra poco.'},503);}
}
