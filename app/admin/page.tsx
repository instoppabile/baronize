import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '../../lib/http.ts';
import AccountNav from '../../components/AccountNav';
import AdminPanel from '../../components/AdminPanel';
export const metadata: Metadata = { title: 'Amministrazione', robots: { index: false, follow: false } };
export const dynamic='force-dynamic';
export default async function Admin(){const {db,session,account}=await auth();if(!session||!account)redirect('/login');if(account.role!=='admin')redirect('/');return <><AccountNav user={{username:account.username,role:account.role,csrf:session.csrf}}/><main><AdminPanel csrf={session.csrf} initialUsers={db.list()} maxUsers={db.maxUsers}/></main></>;}
