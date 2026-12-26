import { ChevronLeft, ChevronRight, SearchX } from 'lucide-react';
import Link from 'next/link';

import ProductCard from '@/components/product/ProductCard';
import Empty from '@/components/ui/Empty';
import { SORTS, getMenu, listProducts, type ListQuery } from '@/lib/catalog';
import { categoryLabel, findShop, shopHref } from '@/lib/shops';
import { cn } from '@/lib/utils';

import Filters from './Filters';

function Pagination({ path, query, pages, saleFixed }: { path: string; query: ListQuery; pages: number; saleFixed?: boolean }) {
  if (pages < 2) return null;
  const href = (page: number) => {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    query.colors.forEach((color) => params.append('color', color.toLowerCase()));
    if (query.min !== undefined) params.set('min', String(query.min));
    if (query.max !== undefined) params.set('max', String(query.max));
    if (query.inStock) params.set('stock', '1');
    if (query.onSale && !saleFixed) params.set('sale', '1');
    if (query.sort !== 'relevance') params.set('sort', query.sort);
    if (page > 1) params.set('page', String(page));
    return params.size ? `${path}?${params}` : path;
  };
  const near = [...new Set([1, query.page - 1, query.page, query.page + 1, pages])].filter((page) => page >= 1 && page <= pages);
  const box = 'inline-flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm font-semibold';
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-2" data-testid="pagination">
      {query.page > 1 && <Link href={href(query.page - 1)} className={cn(box, 'bg-card hover:border-ink')} aria-label="Previous page"><ChevronLeft className="h-4 w-4" aria-hidden /></Link>}
      {near.map((page, index) => (
        <span key={page} className="flex items-center gap-2">
          {index > 0 && page - near[index - 1] > 1 && <span aria-hidden>…</span>}
          <Link href={href(page)} aria-label={`Page ${page}`} aria-current={page === query.page ? 'page' : undefined} className={cn(box, page === query.page ? 'border-accent bg-accent text-[#1F2937]' : 'bg-card hover:border-ink')}>{page}</Link>
        </span>
      ))}
      {query.page < pages && <Link href={href(query.page + 1)} className={cn(box, 'bg-card hover:border-ink')} aria-label="Next page"><ChevronRight className="h-4 w-4" aria-hidden /></Link>}
    </nav>
  );
}

async function Categories({ query }: { query: ListQuery }) {
  const menu = await getMenu();
  const current = menu.find((entry) => entry.slug === query.shop);
  const links = current
    ? [{ label: `All ${findShop(current.slug)!.label}`, href: shopHref(current.slug), count: current.total, active: !query.category },
        ...current.categories.map((category) => ({ label: categoryLabel(category.value), href: shopHref(current.slug, category.value), count: category.count, active: query.category === category.value }))]
    : menu.map((entry) => ({ label: findShop(entry.slug)!.label, href: shopHref(entry.slug), count: entry.total, active: false }));
  return (
    <nav aria-label="Categories" className="py-5">
      <p className="mb-2 font-semibold">{current ? 'Categories' : 'Departments'}</p>
      <ul className="-mx-2 max-h-72 overflow-y-auto">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} aria-current={link.active ? 'page' : undefined} className={cn('flex justify-between gap-2 rounded px-2 py-1.5 text-sm hover:bg-surface', link.active && 'bg-surface font-semibold')}>
              <span>{link.label}</span><span className="text-muted tabular-nums">{link.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default async function Listing({ path, query, saleFixed }: { path: string; query: ListQuery; saleFixed?: boolean }) {
  const { products, total, pages, colors, maxPrice } = await listProducts(query);
  return (
    <Filters
      total={total} maxPrice={maxPrice} saleFixed={saleFixed}
      colors={colors.map(({ name, swatch }) => ({ name, swatch }))}
      sorts={Object.entries(SORTS)}
      value={{ q: query.q, colors: query.colors, min: query.min, max: query.max, inStock: query.inStock, onSale: query.onSale, sort: query.sort }}
      categories={<Categories query={query} />}
    >
      {products.length ? (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" data-testid="product-grid">
            {products.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}
          </ul>
          <Pagination path={path} query={query} pages={pages} saleFixed={saleFixed} />
        </>
      ) : <Empty icon={SearchX} title="No products found" text="Try another word, a wider price range or fewer filters." />}
    </Filters>
  );
}
