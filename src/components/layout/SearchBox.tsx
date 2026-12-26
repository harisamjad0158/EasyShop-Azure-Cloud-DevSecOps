'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';

import ProductImage from '@/components/product/ProductImage';
import { productHref } from '@/lib/shops';
import { api, cn, formatPrice } from '@/lib/utils';
import type { Product } from '@/types/product';

export default function SearchBox({ className }: { className?: string }) {
  const router = useRouter();
  const listId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; products: Product[] } | null>(null);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      api<{ products: Product[] }>(`/api/products/suggest?q=${encodeURIComponent(term)}`)
        .then(({ products }) => current && setFound({ q: term, products }))
        .catch(() => undefined);
    }, 180);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [term]);

  const products = term.length >= 2 && found?.q === term ? found.products : [];
  const show = open && term.length >= 2 && found?.q === term;
  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    router.push(href);
  };

  return (
    <form
      ref={form} role="search" action="/search" className={cn('relative', className)}
      onSubmit={(event) => {
        event.preventDefault();
        if (active >= 0 && products[active]) go(productHref(products[active].id));
        else if (term) go(`/search?q=${encodeURIComponent(term)}`);
      }}
      onBlur={(event) => !form.current?.contains(event.relatedTarget) && setOpen(false)}
    >
      <div className="flex h-11 overflow-hidden rounded-md border border-line bg-card focus-within:border-ink">
        <input
          name="q" type="search" value={q} maxLength={100} autoComplete="off" placeholder="Search products, categories, authors"
          role="combobox" aria-label="Search products" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="min-w-0 flex-1 bg-transparent px-4 text-base text-ink placeholder:text-muted focus-visible:ring-0 sm:text-sm"
          onChange={(event) => { setQ(event.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
            if (!products.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (i + step + products.length + (i === -1 && step === -1 ? 1 : 0)) % products.length);
          }}
        />
        <button type="submit" className="flex w-14 items-center justify-center bg-accent text-[#1F2937] hover:bg-[#ffd23d]" aria-label="Search">
          <Search className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div id={listId} role="listbox" aria-label="Suggestions" hidden={!show} className="panel absolute inset-x-0 top-full z-50 mt-1 overflow-hidden shadow-card" data-testid="suggestions">
        {products.map((product, index) => (
          <a
            key={product.id} id={`${listId}-${index}`} role="option" aria-selected={index === active} href={productHref(product.id)} tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => { event.preventDefault(); go(productHref(product.id)); }}
            className={cn('flex items-center gap-3 px-3 py-2 hover:bg-surface', index === active && 'bg-surface')}
          >
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded bg-white"><ProductImage src={product.images[0]} alt="" sizes="44px" className="p-0.5" /></span>
            <span className="min-w-0 flex-1 truncate text-sm">{product.title}</span>
            <span className="text-sm font-semibold tabular-nums">{formatPrice(product.price)}</span>
          </a>
        ))}
        {show && !products.length && <p className="px-4 py-3 text-sm text-muted">No product name contains “{term}”. Press Enter to search descriptions too.</p>}
      </div>
    </form>
  );
}
