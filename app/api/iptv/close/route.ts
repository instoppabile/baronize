import { auth, body, json, sameOrigin, text } from '../../../../lib/http.ts';
export const runtime='nodejs';
export async function POST(request:Request){if(!sameOrigin(request))return json({error:'Accesso negato'},403);try{const {session}=await auth();if(!session||request.headers.get('x-csrf-token')!==session.csrf)return json({error:'Accesso negato'},403);const data=await body(request);if(text(data.id,64))session.channels.delete(data.id);return json({ok:true});}catch{return json({error:'Richiesta non valida'},400);}}
