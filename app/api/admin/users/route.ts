import { auth, body, json, sameOrigin, text } from '../../../../lib/http.ts';
import { validUsername, PASSWORD_HELP } from '../../../../lib/security.ts';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET() {try{const {db,account}=await auth();if(account?.role!=='admin')return json({error:'Accesso negato'},403);return json({users:db.list(),maxUsers:db.maxUsers});}catch{return json({error:'Servizio non disponibile'},503);}}
export async function POST(request:Request) {
  if(!sameOrigin(request))return json({error:'Richiesta non consentita'},403);
  try {const {db,account,session}=await auth();if(account?.role!=='admin'||!session||request.headers.get('x-csrf-token')!==session.csrf)return json({error:'Accesso negato'},403);
    if(!db.limit('admin-write',20,60000))return json({error:'Attendi un minuto'},429);
    const data=await body(request);if(!validUsername(data.username))return json({error:'Nome utente: 3–32 caratteri, lettere minuscole, numeri, punto, trattino o underscore.'},400);
    if(data.action==='create') {if(!text(data.password))return json({error:PASSWORD_HELP},400);await db.create(data.username,data.password);return json({ok:true});}
    if(data.action==='activation')return json({code:db.activateCode(data.username),expiresMinutes:15});
    if(data.action==='delete'){await db.remove(data.username);return json({ok:true});}
    return json({error:'Operazione non valida'},400);
  }catch{return json({error:`Operazione non riuscita: verifica nome utente e password. ${PASSWORD_HELP}`},400);}
}
