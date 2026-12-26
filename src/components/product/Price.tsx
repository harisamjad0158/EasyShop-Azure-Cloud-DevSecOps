import { cn, formatPrice } from '@/lib/utils';
import type { Product } from '@/types/product';

export function Price({ product, className }: { product: Product; className?: string }) {
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2', className)}>
      <span className="font-bold tabular-nums">{formatPrice(product.price)}</span>
      {product.oldPrice && (
        <s className="text-[0.8em] text-muted tabular-nums"><span className="sr-only">Previous price </span>{formatPrice(product.oldPrice)}</s>
      )}
    </p>
  );
}

export function Stock({ stock, className }: { stock: number; className?: string }) {
  return (
    <p className={cn('text-xs font-medium', stock > 0 ? 'text-success' : 'text-danger', className)}>
      {stock === 0 ? 'Sold out' : stock <= 5 ? `Only ${stock} left` : 'In stock'}
    </p>
  );
}
