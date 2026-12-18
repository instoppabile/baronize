import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '../../lib/http.ts';
import Experience from '../../components/Experience';
import AccountNav from '../../components/AccountNav';

export const metadata: Metadata = { title: 'Area riservata', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function IptvPage() {
  let user: { username: string; role: string; csrf: string } | null = null;
  try {
    const { session, account } = await auth();
    if (session && account) user = { username: account.username, role: account.role, csrf: session.csrf };
  } catch {
    // Keep the private area closed when authentication is unavailable.
  }
  if (!user) redirect('/login');
  return <><AccountNav user={user} /><Experience initialTab="iptv" csrf={user.csrf} /></>;
}
