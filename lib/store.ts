import { mkdir, readFile, rename, writeFile, chmod } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { PrivateStore } from './security.ts';

declare global { var baronizeStore: Promise<PrivateStore> | undefined; }
export function store():Promise<PrivateStore> {
  if(!globalThis.baronizeStore)globalThis.baronizeStore=initialize();return globalThis.baronizeStore;
}
async function initialize() {
  const origin=new URL(process.env.APP_ORIGIN??'');
  if(origin.origin!==process.env.APP_ORIGIN||!['http:','https:'].includes(origin.protocol)||(!['localhost','127.0.0.1'].includes(origin.hostname)&&origin.protocol!=='https:'))throw new Error('Invalid application origin');
  for(const [name,min,max] of [['MAX_PARALLEL_CHANNELS',1,9],['MAX_LIVE_CHANNELS',1,32],['RELAY_RAM_MB',16,512]] as const){if(process.env[name]!==undefined){const value=Number(process.env[name]);if(!Number.isInteger(value)||value<min||value>max)throw new Error('Invalid relay limits');}}
  if(process.env.IPTV_CHANNEL_FORMAT&&!['auto','hls','ts'].includes(process.env.IPTV_CHANNEL_FORMAT))throw new Error('Invalid channel format');
  const admin=process.env.ADMIN_USERNAME??'',hash=process.env.ADMIN_PASSWORD_HASH??'';
  // Runtime data is provisioned on the server, not bundled into the build.
  const filename=path.resolve(/* turbopackIgnore: true */ process.env.ROSTER_FILE??'./data/usernames.json');
  let names:string[]=[];
  try {const raw=await readFile(/* turbopackIgnore: true */ filename,'utf8');const data:unknown=JSON.parse(raw);if(!Array.isArray(data)||data.length>999||!data.every(n=>typeof n==='string'))throw Error();names=data;}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw new Error('Invalid roster file');}
  const instance=new PrivateStore(admin,hash,names,async names=>{
    await mkdir(path.dirname(filename),{recursive:true,mode:0o700});
    const temp=`${filename}.${randomBytes(8).toString('hex')}.tmp`;
    await writeFile(temp,JSON.stringify(names),{mode:0o600,flag:'wx'});await rename(temp,filename);await chmod(filename,0o600);
  },Number(process.env.MAX_USERS??10));
  const timer=setInterval(()=>{for(const id of instance.sessions.keys())instance.getSession(id,false);},30000);timer.unref();
  return instance;
}
