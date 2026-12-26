'use client';

import { CheckCircle2, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import CartDrawer from '@/components/cart/CartDrawer';
import ProductImage from '@/components/product/ProductImage';
import QuickView from '@/components/product/QuickView';
import { useAppDispatch, useAppSelector } from '@/lib/state/hooks';
import { setCompare, showToast } from '@/lib/state/store';

function Toaster() {
  const dispatch = useAppDispatch();
  const toast = useAppSelector((state) => state.ui.toast);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => dispatch(showToast(null)), 4500);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);
  const Icon = toast?.tone === 'error' ? XCircle : CheckCircle2;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6" data-testid="toast">
      {toast && (
        <p key={toast.id} className="pointer-events-auto flex max-w-md animate-fade-up items-center gap-3 rounded-md bg-[#111827] px-4 py-3 text-sm text-white shadow-card ring-1 ring-white/20">
          <Icon className={toast.tone === 'error' ? 'h-5 w-5 shrink-0 text-[#fca5a5]' : 'h-5 w-5 shrink-0 text-accent'} aria-hidden />
          <span className="line-clamp-2">{toast.text}</span>
        </p>
      )}
    </div>
  );
}

function CompareBar() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const items = useAppSelector((state) => state.compare.items);
  if (!items.length || ['/compare', '/checkout'].includes(pathname)) return null;
  return (
    <aside aria-label="Products to compare" className="panel fixed bottom-20 left-4 z-20 flex items-center gap-2 p-2 shadow-card sm:bottom-4">
      {items.map((item) => <span key={item.id} title={item.title} className="relative h-10 w-10 overflow-hidden rounded bg-white"><ProductImage src={item.images[0]} alt={item.title} sizes="40px" /></span>)}
      <Link href="/compare" className="btn-accent h-10 px-3">Compare {items.length}</Link>
      <button type="button" className="icon-btn h-9 w-9" aria-label="Clear comparison" onClick={() => dispatch(setCompare([]))}><X className="h-4 w-4" aria-hidden /></button>
    </aside>
  );
}

export default function Overlays() {
  return (
    <>
      <CartDrawer />
      <QuickView />
      <CompareBar />
      <Toaster />
    </>
  );
}
