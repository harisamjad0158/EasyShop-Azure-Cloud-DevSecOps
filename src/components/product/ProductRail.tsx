'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';

import type { Product } from '@/types/product';

import ProductCard from './ProductCard';

type Props = { title: string; note?: string; products: Product[]; href?: string };

export default function ProductRail({ title, note, products, href }: Props) {
  const list = useRef<HTMLUListElement>(null);
  if (!products.length) return null;
  const move = (direction: 1 | -1) => list.current?.scrollBy({ left: direction * list.current.clientWidth * 0.9, behavior: 'smooth' });

  return (
    <section aria-label={title} className="min-w-0">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl">{title}</h2>
          {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {href && <Link href={href} className="link mr-2 text-sm">View all<span className="sr-only"> {title}</span></Link>}
          <button type="button" className="icon-btn hidden border bg-card sm:inline-flex" aria-label={`Scroll ${title} back`} onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" aria-hidden /></button>
          <button type="button" className="icon-btn hidden border bg-card sm:inline-flex" aria-label={`Scroll ${title} forward`} onClick={() => move(1)}><ChevronRight className="h-5 w-5" aria-hidden /></button>
        </div>
      </div>
      <ul ref={list} className="no-bar -m-1 flex snap-x scroll-px-1 gap-3 overflow-x-auto p-1 pb-4 sm:gap-4">
        {products.map((product) => (
          <li key={product.id} className="w-[46%] min-w-[158px] shrink-0 snap-start sm:w-[220px] lg:w-[232px]">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
