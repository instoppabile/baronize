import { randomBytes, scryptSync } from 'node:crypto';
const password=randomBytes(24).toString('base64url'),salt=randomBytes(16).toString('hex');
const hash=scryptSync(password,salt,64,{N:131072,r:8,p:1,maxmem:160*1024*1024}).toString('hex');
process.stdout.write(`Password bootstrap admin (conservala privatamente): ${password}\nADMIN_PASSWORD_HASH='scrypt$131072$8$1$${salt}$${hash}'\n`);
