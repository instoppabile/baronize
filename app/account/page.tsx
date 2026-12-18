import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '../../lib/http.ts';
import AuthForm from '../../components/AuthForm';
import AccountNav from '../../components/AccountNav';
export const metadata: Metadata = { title: 'Impostazioni account', robots: { index: false, follow: false } };
export const dynamic='force-dynamic';
export default async function Account(){const {session,account}=await auth();if(!session||!account)redirect('/login');return <><AccountNav user={{username:account.username,role:account.role,csrf:session.csrf}}/><main><AuthForm change csrf={session.csrf}/>{account.role==='admin'&&<p className="tip">La password admin modificata vale fino al riavvio. Dopo il riavvio torna valida quella di bootstrap configurata nell’env.</p>}</main></>;}
