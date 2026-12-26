'use client';

import { Eye, ShoppingCart, Star } from 'lucide-react';
import Link from 'next/link';

import { useAppDispatch, useShop } from '@/lib/state/hooks';
import { setQuickView } from '@/lib/state/store';
import { categoryLabel, productHref } from '@/lib/shops';
import type { Product } from '@/types/product';

import CompareButton from './CompareButton';
import { Price, Stock } from './Price';
import ProductImage from './ProductImage';
import WishButton from './WishButton';

/** Sizes or colours must be picked when there is more than one. */
export const needsChoice = (product: Product) => product.sizes.length > 1 || product.colors.length > 1;

const tool = 'flex h-9 w-9 items-center justify-center rounded-full border border-[#dfe3e9] bg-white text-[#1F2937] shadow-sm transition-colors hover:border-[#1F2937]';

export default function ProductCard({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const { add } = useShop();
  const choose = needsChoice(product);
  const quickView = () => dispatch(setQuickView(product));

  return (
    <article className="panel group relative flex h-full flex-col overflow-hidden transition-shadow duration-200 hover:shadow-card" data-testid="product-card" data-id={product.id}>
      <div className="relative aspect-square overflow-hidden bg-white">
        <ProductImage
          src={product.images[0]}
          alt=""
          sizes="(min-width: 1280px) 240px, (min-width: 768px) 30vw, 46vw"
          className="p-4 transition-transform duration-300 group-hover:scale-105"
        />
        <Link href={productHref(product.id)} className="absolute inset-0" tabIndex={-1} aria-hidden />
        <div className="absolute right-2 top-2 flex flex-col gap-1.5">
          <WishButton product={product} className={tool} />
          <button type="button" className={`${tool} transition-opacity lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover:opacity-100`} aria-label={`Quick view of ${product.title}`} onClick={quickView} data-testid="quick-view">
            <Eye className="h-[18px] w-[18px]" aria-hidden />
          </button>
          <CompareButton product={product} className={`${tool} hidden transition-opacity sm:flex lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover:opacity-100`} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 border-t p-3 sm:p-4">
        <p className="flex items-center justify-between gap-2 text-xs text-muted">
          <span className="truncate">{categoryLabel(product.categories.at(-1) ?? product.shop)}</span>
          {product.rating > 0 && (
            <span className="flex shrink-0 items-center gap-1" title="Rating from the product catalogue">
              <Star className="h-3.5 w-3.5 fill-accent text-accent" aria-hidden />
              <span className="sr-only">Rating </span>{product.rating}
            </span>
          )}
        </p>
        <h3 className="text-sm font-medium leading-snug tracking-normal">
          <Link href={productHref(product.id)} className="line-clamp-2 min-h-[2.75em] hover:text-accent-text">{product.title}</Link>
        </h3>
        <Price product={product} className="text-lg" />
        <Stock stock={product.stock} />
        <button
          type="button"
          className="btn-line mt-auto h-10 w-full px-2 hover:border-accent hover:bg-accent hover:text-[#1F2937]"
          disabled={product.stock === 0}
          onClick={() => (choose ? quickView() : add(product, { size: product.sizes[0], color: product.colors[0] }))}
          aria-label={`${choose ? 'Choose options for' : 'Add to cart:'} ${product.title}`}
          data-testid={choose ? 'choose-options' : 'add-to-cart'}
        >
          <ShoppingCart className="hidden h-4 w-4 sm:block" aria-hidden />
          {product.stock === 0 ? 'Sold out' : choose ? 'Choose options' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
