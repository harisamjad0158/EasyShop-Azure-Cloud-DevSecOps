import Link from 'next/link';

import { SHOPS, shopHref } from '@/lib/shops';

import Logo from './Logo';

const columns = [
  { title: 'Departments', links: SHOPS.map((shop) => ({ label: shop.label, href: shopHref(shop.slug) })) },
  { title: 'Your account', links: [{ label: 'Profile', href: '/profile' }, { label: 'Orders', href: '/profile/orders' }, { label: 'Wishlist', href: '/wishlist' }, { label: 'Cart', href: '/cart' }] },
  { title: 'Shopping', links: [{ label: 'All products', href: '/search' }, { label: 'Offers', href: '/offers' }, { label: 'Compare', href: '/compare' }, { label: 'Help', href: '/contact' }, { label: 'Privacy', href: '/privacy' }] },
];

export default function Footer() {
  return (
    <footer className="mt-16 bg-bar pb-24 text-white sm:pb-0">
      <div className="wrap grid gap-10 py-12 md:grid-cols-[1.4fr_2fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo onDark />
          <p className="max-w-xs text-sm text-white/75">Electronics, fashion, groceries, books and furniture in one shop. Order online and pay in cash on delivery.</p>
        </div>
        {columns.map((column, index) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-3 text-base">{column.title}</h2>
            <ul className={index === 0 ? 'grid grid-cols-2 gap-x-6' : ''}>
              {column.links.map((link) => <li key={link.href}><Link href={link.href} className="inline-block py-1.5 text-sm text-white/75 hover:text-accent">{link.label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <p className="border-t border-white/15 py-5 text-center text-xs text-white/70">EasyShop is a demonstration shop. Orders are not shipped. Based on the open-source tws-e-commerce-app (MIT).</p>
    </footer>
  );
}
