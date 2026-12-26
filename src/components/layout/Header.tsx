'use client';

import { ChevronDown, ChevronRight, Heart, Home, LayoutGrid, Menu, ShoppingCart, Tag, User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import ProductImage from '@/components/product/ProductImage';
import Dialog from '@/components/ui/Dialog';
import type { MenuShop } from '@/lib/catalog';
import { categoryLabel, findShop, shopHref } from '@/lib/shops';
import { useAppDispatch, useAppSelector } from '@/lib/state/hooks';
import { setCartOpen } from '@/lib/state/store';
import { cn } from '@/lib/utils';

import Logo from './Logo';
import SearchBox from './SearchBox';
import ThemeToggle from './ThemeToggle';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/search', label: 'All products' },
  { href: '/search?sort=newest', label: 'New arrivals' },
  { href: '/offers', label: 'Offers' },
  { href: '/contact', label: 'Help' },
];

const useCartCount = () => useAppSelector((state) => state.cart.lines.reduce((sum, line) => sum + line.quantity, 0));

const Badge = ({ count, testId }: { count: number; testId: string }) =>
  count > 0 ? (
    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold tabular-nums text-[#1F2937]" data-testid={testId}>
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

function MegaMenu({ menu, onNavigate }: { menu: MenuShop[]; onNavigate: () => void }) {
  const [active, setActive] = useState(menu[0]?.slug);
  const current = menu.find((entry) => entry.slug === active) ?? menu[0];
  const shop = findShop(current.slug)!;
  return (
    <div className="panel absolute left-0 top-full z-40 grid w-[min(58rem,calc(100vw-3rem))] animate-fade-up grid-cols-[16rem_1fr] overflow-hidden rounded-t-none shadow-card" data-testid="mega-menu">
      <ul className="border-r bg-surface py-2">
        {menu.map((entry) => {
          const item = findShop(entry.slug)!;
          return (
            <li key={entry.slug}>
              <Link
                href={shopHref(entry.slug)} onClick={onNavigate} onMouseEnter={() => setActive(entry.slug)} onFocus={() => setActive(entry.slug)}
                className={cn('flex items-center gap-3 px-4 py-2.5 text-sm font-medium', entry.slug === current.slug && 'bg-card')}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded bg-white"><Image src={item.icon} alt="" width={20} height={20} className="h-5 w-5 object-contain" /></span>
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-lg font-semibold">{shop.label}</p>
            <p className="text-sm text-muted">{shop.blurb}</p>
          </div>
          <span className="relative h-20 w-20 overflow-hidden rounded bg-white"><ProductImage src={shop.image} alt="" sizes="80px" className="p-1" /></span>
        </div>
        <ul className="grid max-h-72 grid-cols-3 gap-x-6 gap-y-1 overflow-y-auto">
          {current.categories.map((category) => (
            <li key={category.value}>
              <Link href={shopHref(current.slug, category.value)} onClick={onNavigate} className="flex justify-between gap-2 py-1.5 text-sm hover:text-accent-text">
                <span>{categoryLabel(category.value)}</span><span className="text-muted tabular-nums">{category.count}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href={shopHref(current.slug)} onClick={onNavigate} className="link mt-4 inline-block text-sm">See all {current.total} in {shop.label}</Link>
      </div>
    </div>
  );
}

function MobileMenu({ menu, onClose }: { menu: MenuShop[]; onClose: () => void }) {
  return (
    <Dialog title="Menu" side="left" onClose={onClose}>
      <nav aria-label="Mobile" className="p-3" data-testid="mobile-menu">
        <ul>
          {LINKS.map((link) => (
            <li key={link.href}><Link href={link.href} onClick={onClose} className="block rounded-md px-3 py-3 font-medium hover:bg-surface">{link.label}</Link></li>
          ))}
        </ul>
        <p className="px-3 pb-1 pt-4 text-sm font-semibold text-muted">Departments</p>
        {menu.map((entry) => (
          <details key={entry.slug} className="group border-b last:border-0">
            <summary className="flex items-center gap-3 px-3 py-3 font-medium">
              <span className="flex h-7 w-7 items-center justify-center rounded bg-white"><Image src={findShop(entry.slug)!.icon} alt="" width={20} height={20} className="h-5 w-5 object-contain" /></span>
              <span className="flex-1">{findShop(entry.slug)!.label}</span>
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="pb-3 pl-12">
              <li><Link href={shopHref(entry.slug)} onClick={onClose} className="block py-2 text-sm font-semibold">All {findShop(entry.slug)!.label}</Link></li>
              {entry.categories.map((category) => (
                <li key={category.value}><Link href={shopHref(entry.slug, category.value)} onClick={onClose} className="block py-2 text-sm">{categoryLabel(category.value)}</Link></li>
              ))}
            </ul>
          </details>
        ))}
      </nav>
    </Dialog>
  );
}

export default function Header({ menu }: { menu: MenuShop[] }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const user = useAppSelector((state) => state.auth.user);
  const wishes = useAppSelector((state) => state.wishlist.ids.length);
  const cartCount = useCartCount();
  const [departments, setDepartments] = useState(false);
  const [mobile, setMobile] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!departments) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !anchor.current?.contains(event.target as Node)) setDepartments(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [departments]);

  return (
    <>
      <div className="bg-bar text-white">
        <p className="wrap flex justify-center gap-x-8 py-2 text-center text-xs sm:text-sm">
          <span>Pay in cash when your order arrives</span>
          <span className="hidden md:inline">{menu.reduce((sum, shop) => sum + shop.total, 0)} products in {menu.length} departments</span>
          <Link href={user ? '/profile/orders' : '/register'} className="hidden font-semibold text-accent hover:underline sm:inline">{user ? 'See your orders' : 'Create a free account'}</Link>
        </p>
      </div>
      <header className="sticky top-0 z-30 border-b bg-page">
        <div className="wrap flex flex-wrap items-center gap-x-2 gap-y-2 py-3 lg:flex-nowrap lg:gap-x-8">
          <button type="button" className="icon-btn -ml-2 lg:hidden" aria-label="Open menu" onClick={() => setMobile(true)} data-testid="open-menu"><Menu className="h-6 w-6" aria-hidden /></button>
          <Logo />
          <SearchBox className="order-last w-full lg:order-none lg:w-auto lg:flex-1" />
          <div className="ml-auto flex items-center sm:gap-1">
            <ThemeToggle />
            <Link href={user ? '/profile' : '/login'} className="icon-btn w-auto gap-2 px-2.5" aria-label={user ? `Account of ${user.name}` : 'Sign in'} data-testid="account">
              <User className="h-5 w-5" aria-hidden />
              <span className="hidden max-w-28 truncate text-sm font-medium xl:inline">{user ? user.name.split(' ')[0] : 'Sign in'}</span>
            </Link>
            <Link href="/wishlist" className="icon-btn relative hidden sm:inline-flex" aria-label={`Wishlist, ${wishes} products`}><Heart className="h-5 w-5" aria-hidden /><Badge count={wishes} testId="wish-count" /></Link>
            <button type="button" className="icon-btn relative" aria-label={`Open cart, ${cartCount} items`} onClick={() => dispatch(setCartOpen(true))} data-testid="open-cart"><ShoppingCart className="h-5 w-5" aria-hidden /><Badge count={cartCount} testId="cart-count" /></button>
          </div>
        </div>
        <div className="wrap hidden items-center gap-8 lg:flex">
          <div ref={anchor} className="relative">
            <button type="button" className="flex h-12 w-64 items-center gap-3 rounded-t-md bg-accent px-4 text-sm font-semibold text-[#1F2937]" aria-expanded={departments} onClick={() => setDepartments((open) => !open)} data-testid="departments">
              <LayoutGrid className="h-4 w-4" aria-hidden /> <span className="flex-1 text-left">Shop by department</span>
              <ChevronDown className={cn('h-4 w-4 transition-transform', departments && 'rotate-180')} aria-hidden />
            </button>
            {departments && menu.length > 0 && <MegaMenu menu={menu} onNavigate={() => setDepartments(false)} />}
          </div>
          <nav aria-label="Main">
            <ul className="flex gap-7 text-sm font-medium">
              {LINKS.map((link) => (
                <li key={link.href}><Link href={link.href} aria-current={pathname === link.href ? 'page' : undefined} className="border-b-2 border-transparent py-3.5 hover:border-accent aria-[current=page]:border-accent">{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      {mobile && <MobileMenu menu={menu} onClose={() => setMobile(false)} />}
    </>
  );
}

/** Fixed navigation at the bottom of small screens. */
export function BottomBar() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const wishes = useAppSelector((state) => state.wishlist.ids.length);
  const cartCount = useCartCount();
  const item = 'relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-ink aria-[current=page]:text-accent-text';
  const links = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/shops', label: 'Shops', icon: LayoutGrid },
    { href: '/offers', label: 'Offers', icon: Tag },
    { href: '/wishlist', label: 'Wishlist', icon: Heart, count: wishes },
  ];
  return (
    <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-page pb-[env(safe-area-inset-bottom)] sm:hidden">
      {links.map(({ href, label, icon: Icon, count }) => (
        <Link key={href} href={href} className={item} aria-current={pathname === href ? 'page' : undefined}>
          <span className="relative"><Icon className="h-5 w-5" aria-hidden />{count ? <span className="absolute -right-3 -top-1.5 rounded-full bg-accent px-1 text-[10px] font-bold text-[#1F2937]">{count}</span> : null}</span>{label}
        </Link>
      ))}
      <button type="button" className={item} onClick={() => dispatch(setCartOpen(true))}>
        <span className="relative"><ShoppingCart className="h-5 w-5" aria-hidden />{cartCount > 0 && <span className="absolute -right-3 -top-1.5 rounded-full bg-accent px-1 text-[10px] font-bold text-[#1F2937]">{cartCount}</span>}</span>Cart
      </button>
    </nav>
  );
}
