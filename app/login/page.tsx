import type { Metadata } from 'next';
import AuthForm from '../../components/AuthForm';
export const metadata: Metadata = { title: 'Accedi', robots: { index: false, follow: false } };
export const dynamic='force-dynamic';
export default function Login(){return <main><div className="account-nav"><a href="/">YouTube Visualizer pubblico</a></div><AuthForm/></main>;}
