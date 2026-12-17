import { auth, json } from '../../../../lib/http.ts';
import { channels } from '../../../../lib/playlist.ts';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET() {try{const {session}=await auth();if(!session)return json({error:'Accedi per continuare'},401);return json({channels:(await channels()).map(({id,name,group,format})=>({id,name,group,format})),maxParallel:Math.min(9,Math.max(1,Number(process.env.MAX_PARALLEL_CHANNELS)||4))});}catch{return json({error:'Playlist non disponibile. L’admin deve verificare configurazione e origini autorizzate.'},503);}}
