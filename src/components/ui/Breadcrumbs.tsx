import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

export default function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="py-4 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {[{ label: 'Home', href: '/' }, ...items].map((item, index, all) => (
          <li key={item.label} className="flex min-w-0 items-center gap-1.5">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            {item.href && index < all.length - 1
              ? <Link href={item.href} className="hover:text-ink hover:underline">{item.label}</Link>
              : <span aria-current="page" className="truncate text-ink">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
