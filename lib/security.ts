import { randomBytes, scrypt, timingSafeEqual, createHash, createHmac } from 'node:crypto';

export const PASSWORD_HELP = 'Usa 15–128 caratteri: una passphrase lunga oppure una password casuale. Evita sequenze, ripetizioni e il nome utente.';
export function validUsername(value: unknown): value is string { return typeof value === 'string' && /^[a-z0-9][a-z0-9_.-]{2,31}$/.test(value); }
export function strongPassword(value: unknown, username: string): value is string {
  if (typeof value !== 'string' || value.length < 15 || value.length > 128 || /[\x00-\x1f\x7f]/.test(value)) return false;
  const lower=value.toLowerCase();
  return value.trim().length >= 15 && new Set(value).size >= 6 && !lower.includes(username.toLowerCase()) && !/(.)\1{5}/u.test(value) && !['password','qwerty','123456','abcdef','letmein','changeme'].some(p=>lower.includes(p));
}
function derive(password: string, salt: string): Promise<Buffer> { return new Promise((resolve,reject)=>scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:160*1024*1024},(err,key)=>err?reject(err):resolve(key))); }
export async function hashPassword(password: string) { const salt=randomBytes(16).toString('hex'); return `scrypt$131072$8$1$${salt}$${(await derive(password,salt)).toString('hex')}`; }
export function validHash(hash: string) { return /^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(hash); }
export async function verifyPassword(password: string, hash: string) { if(!validHash(hash))return false;const parts=hash.split('$');return timingSafeEqual(await derive(password,parts[4]),Buffer.from(parts[5],'hex')); }
export const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export const token=()=>randomBytes(32).toString('base64url');

export type Account = { username: string; role: 'admin'|'user'; hash?: string; revision: number; activation?: { hash: string; expires: number } };
export type Session = { id: string; username: string; revision: number; expires: number; idle: number; csrf: string; requests: Set<AbortController>; channels:Map<string,number> };
export class PrivateStore {
  private saveNames:(names:string[])=>Promise<void>; readonly maxUsers:number;
  accounts = new Map<string, Account>(); sessions = new Map<string, Session>();
  private rates = new Map<string,{count:number;until:number}>(); private rateKey=randomBytes(32); private hashing=0;
  constructor(admin: string, hash: string, names: string[], saveNames: (names:string[])=>Promise<void>, maxUsers=10) {
    this.saveNames=saveNames;this.maxUsers=maxUsers;
    if(!validUsername(admin)||!validHash(hash))throw new Error('Invalid bootstrap configuration');
    if(!Number.isInteger(maxUsers)||maxUsers<1||maxUsers>1000||names.length>=maxUsers)throw new Error('Invalid account limit');
    this.accounts.set(admin,{username:admin,role:'admin',hash,revision:0});
    for(const username of names) {if(!validUsername(username)||username===admin||this.accounts.has(username))throw new Error('Invalid roster');this.accounts.set(username,{username,role:'user',revision:0});}
  }
  limit(key:string,max:number,windowMs:number) {
    const now=Date.now(); for(const [k,v] of this.rates)if(v.until<=now)this.rates.delete(k);
    const opaque=createHmac('sha256',this.rateKey).update(key).digest('hex');
    let entry=this.rates.get(opaque);if(!entry){if(this.rates.size>=10000)return false;entry={count:0,until:now+windowMs};this.rates.set(opaque,entry);}return ++entry.count<=max;
  }
  async expensive<T>(fn:()=>Promise<T>):Promise<T> {if(this.hashing>=2)throw new Error('Busy');this.hashing++;try{return await fn();}finally{this.hashing--;}}
  async login(username:string,password:string) {
    if(!this.limit('login-global',60,60000)||!this.limit(`login:${username}`,8,900000))return null;
    const account=this.accounts.get(username);const dummy=this.accounts.values().next().value!.hash!;const revision=account?.revision;
    const valid=await this.expensive(()=>verifyPassword(password,account?.hash??dummy));
    if(!account?.hash||!valid||account.revision!==revision||this.accounts.get(username)!==account)return null;return this.newSession(account);
  }
  newSession(account: Account) {
    for(const [id,s] of this.sessions)if(!this.getSession(id,false))this.revoke(id);
    const own=[...this.sessions.values()].filter(s=>s.username===account.username);if(own.length>=5)this.revoke(own[0].id);
    if(this.sessions.size>=2000)throw new Error('Busy');
    const raw=token(),id=digest(raw);const session:Session={id,username:account.username,revision:account.revision,expires:Date.now()+12*3600000,idle:Date.now()+1800000,csrf:token(),requests:new Set(),channels:new Map()};this.sessions.set(id,session);return {raw,session};
  }
  getSession(id:string,touch=true) {const s=this.sessions.get(id);if(!s)return null;const a=this.accounts.get(s.username);if(!a||s.revision!==a.revision||s.expires<=Date.now()||s.idle<=Date.now()){this.revoke(id);return null;}if(touch)s.idle=Math.min(s.expires,Date.now()+1800000);return s;}
  revoke(id:string) {const s=this.sessions.get(id);this.sessions.delete(id);s?.requests.forEach(c=>c.abort());}
  revokeUser(username:string) {for(const [id,s] of this.sessions)if(s.username===username)this.revoke(id);}
  allowChannel(session:Session,id:string,max:number) {const active=new Set<string>();for(const s of this.sessions.values())if(s.username===session.username){for(const [key,until] of s.channels){if(until<=Date.now())s.channels.delete(key);else active.add(key);}}if(!active.has(id)&&active.size>=max)return false;session.channels.set(id,Date.now()+45000);return true;}
  list() {return [...this.accounts.values()].map(a=>({username:a.username,role:a.role,pending:!a.hash}));}
  private writing=false;
  async create(username:string,password:string) {
    if(this.writing)throw new Error('Busy');if(!validUsername(username)||!strongPassword(password,username)||this.accounts.has(username)||this.accounts.size>=this.maxUsers)throw new Error('Invalid account or account limit');
    this.writing=true;
    try {const hash=await this.expensive(()=>hashPassword(password));const names=[...this.accounts.values()].filter(a=>a.role==='user').map(a=>a.username);await this.saveNames([...names,username]);this.accounts.set(username,{username,role:'user',hash,revision:0});}finally{this.writing=false;}
  }
  async remove(username:string) {if(this.writing)throw new Error('Busy');const a=this.accounts.get(username);if(!a||a.role==='admin')throw new Error('Invalid account');this.writing=true;try{await this.saveNames([...this.accounts.values()].filter(a=>a.role==='user'&&a.username!==username).map(a=>a.username));this.accounts.delete(username);this.revokeUser(username);}finally{this.writing=false;}}
  activateCode(username:string) {const a=this.accounts.get(username);if(!a||a.role==='admin')throw new Error('Invalid account');const code=token();a.hash=undefined;a.revision++;a.activation={hash:digest(code),expires:Date.now()+15*60000};this.revokeUser(username);return code;}
  async activate(username:string,code:string,password:string) {
    if(!this.limit('activate-global',30,60000)||!this.limit(`activate:${username}`,8,900000))return false;
    const a=this.accounts.get(username),activation=a?.activation;
    if(!a||!activation||activation.expires<Date.now()||!timingSafeEqual(Buffer.from(digest(code),'hex'),Buffer.from(activation.hash,'hex'))||!strongPassword(password,username))return false;
    // Reserve the one-use capability before awaiting password hashing.
    a.activation=undefined;
    const revision=a.revision;const hash=await this.expensive(()=>hashPassword(password));
    if(this.accounts.get(username)!==a||a.revision!==revision)return false;
    a.hash=hash;a.revision++;return true;
  }
  async changePassword(session:Session,current:string,next:string) {
    const a=this.accounts.get(session.username);if(!a?.hash||!strongPassword(next,session.username)||current===next||!this.limit(`password:${session.username}`,5,900000))return false;
    const revision=a.revision;
    const hash=await this.expensive(async()=>await verifyPassword(current,a.hash!)?await hashPassword(next):null);
    if(!hash||a.revision!==revision||!this.getSession(session.id,false)||this.accounts.get(a.username)!==a)return false;
    a.hash=hash;a.revision++;this.revokeUser(a.username);return true;
  }
}
