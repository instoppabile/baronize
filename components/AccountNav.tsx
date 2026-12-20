'use client';
import Link from 'next/link';
type User = { username: string; role: string; csrf: string };

export default function AccountNav({ user }: { user: User }) {
  async function logout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'x-csrf-token': user.csrf },
      });
      if (response.ok) location.assign('/login');
    } catch {
      // The session expires server-side.
    }
  }

  return (
    <div className="account-nav">
      <span>{user.username}</span>
      <Link href="/">Baronize</Link>
      <Link href="/iptv">IPTV</Link>
      <Link href="/account">Password</Link>
      {user.role === 'admin' && <Link href="/admin">Admin</Link>}
      <button onClick={logout} type="button">Esci</button>
    </div>
  );
}
