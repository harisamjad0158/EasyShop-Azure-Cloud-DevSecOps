'use client';

import { SlidersHorizontal } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';

import { cn } from '@/lib/utils';

type Props = {
  colors: { name: string; swatch: string }[];
  sorts: [string, string][];
  maxPrice: number;
  total: number;
  value: { q?: string; colors: string[]; min?: number; max?: number; inStock: boolean; onSale: boolean; sort: string };
  /** Fixed by the page (offers), so it is not repeated in the address. */
  saleFixed?: boolean;
  categories?: React.ReactNode;
  children: React.ReactNode;
};

/** Filter form: works as a plain GET form and updates in place with JavaScript. */
export default function Filters({ colors, sorts, maxPrice, total, value, saleFixed, categories, children }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const apply = () => {
    const params = new URLSearchParams();
    for (const [key, entry] of new FormData(form.current!)) {
      if (entry && !(key === 'sort' && entry === 'relevance')) params.append(key, String(entry));
    }
    start(() => router.push(params.size ? `${pathname}?${params}` : pathname, { scroll: false }));
  };
  const filtered = value.colors.length > 0 || value.min !== undefined || value.max !== undefined || value.inStock || (value.onSale && !saleFixed);
  const group = 'border-t py-5';

  return (
    <form
      ref={form} action={pathname} key={JSON.stringify(value)}
      onSubmit={(event) => { event.preventDefault(); apply(); }}
      className="grid items-start gap-6 lg:grid-cols-[16rem_1fr]"
    >
      {value.q && <input type="hidden" name="q" value={value.q} />}
      <aside aria-label="Filters" className={cn('panel px-5 lg:sticky lg:top-40 lg:block', !open && 'hidden')} data-testid="filters">
        {categories}
        <fieldset className={cn(group, !categories && 'border-t-0')}>
          <legend className="float-left mb-3 w-full font-semibold">Price</legend>
          <div className="clear-both flex items-center gap-2">
            <input className="field px-2" type="number" name="min" min={0} step="any" inputMode="decimal" placeholder="0" aria-label="Lowest price" defaultValue={value.min} />
            <span aria-hidden>to</span>
            <input className="field px-2" type="number" name="max" min={0} step="any" inputMode="decimal" placeholder={String(maxPrice)} aria-label="Highest price" defaultValue={value.max} />
          </div>
          <button type="submit" className="btn-line mt-3 h-10 w-full">Apply price</button>
        </fieldset>
        <fieldset className={group}>
          <legend className="float-left mb-2 w-full font-semibold">Show</legend>
          <label className="clear-both flex items-center gap-3 py-1.5 text-sm"><input type="checkbox" name="stock" value="1" defaultChecked={value.inStock} onChange={apply} className="h-4 w-4 accent-[#FFC400]" /> In stock only</label>
          {!saleFixed && <label className="flex items-center gap-3 py-1.5 text-sm"><input type="checkbox" name="sale" value="1" defaultChecked={value.onSale} onChange={apply} className="h-4 w-4 accent-[#FFC400]" /> Reduced price</label>}
        </fieldset>
        {colors.length > 0 && (
          <fieldset className={group}>
            <legend className="float-left mb-2 w-full font-semibold">Colour</legend>
            <div className="clear-both grid grid-cols-2 gap-x-3">
              {colors.map((color) => (
                <label key={color.name} className="flex items-center gap-2 py-1.5 text-sm">
                  <input type="checkbox" name="color" value={color.name.toLowerCase()} defaultChecked={value.colors.includes(color.name)} onChange={apply} className="h-4 w-4 shrink-0 accent-[#FFC400]" />
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20" style={{ background: color.swatch }} aria-hidden />
                  <span className="truncate">{color.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {filtered && <button type="button" className="btn-line mb-5 w-full" onClick={() => start(() => router.push(value.q ? `${pathname}?q=${encodeURIComponent(value.q)}` : pathname, { scroll: false }))}>Clear filters</button>}
      </aside>
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface px-4 py-2.5">
          <button type="button" className="btn-line h-10 lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="toggle-filters"><SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters</button>
          <p className="text-sm" aria-live="polite" data-testid="result-count"><strong className="tabular-nums">{total}</strong> {total === 1 ? 'product' : 'products'}</p>
          <label className="flex items-center gap-2 text-sm">
            <span className="hidden sm:inline">Sort by</span>
            <select name="sort" aria-label="Sort by" defaultValue={value.sort} onChange={apply} className="field h-10 w-auto pr-8">
              {sorts.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className={cn('transition-opacity', pending && 'opacity-50')} aria-busy={pending}>{children}</div>
      </div>
    </form>
  );
}
