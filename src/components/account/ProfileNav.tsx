'use client';

import { Heart, KeyRound, LogOut, Package, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { api } from '@/lib/utils';

const LINKS = [
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/profile/orders', label: 'Orders', icon: Package },
  { href: '/profile/wishlists', label: 'Wishlist', icon: Heart },
  { href: '/profile/change-password', label: 'Password', icon: KeyRound },
  { href: '/profile/privacy', label: 'Your data', icon: ShieldCheck },
];

export default function ProfileNav() {
  const pathname = usePathname();
  const item = 'flex shrink-0 items-center gap-3 rounded-md px-4 py-3 text-sm font-medium hover:bg-surface aria-[current=page]:bg-accent aria-[current=page]:text-[#1F2937]';
  return (
    <nav aria-label="Account" className="panel no-bar flex gap-1 overflow-x-auto p-2 lg:flex-col">
      {LINKS.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} className={item}><Icon className="h-4 w-4" aria-hidden /> {label}</Link>)}
      <button type="button" className={item} data-testid="logout" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined); window.location.assign('/'); }}><LogOut className="h-4 w-4" aria-hidden /> Sign out</button>
    </nav>
  );
}
