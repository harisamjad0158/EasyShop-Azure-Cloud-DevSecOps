import { Banknote, RotateCcw, Star, Truck } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import BuyBox from '@/components/product/BuyBox';
import Gallery from '@/components/product/Gallery';
import { Price, Stock } from '@/components/product/Price';
import ProductRail from '@/components/product/ProductRail';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { getProduct, relatedProducts } from '@/lib/catalog';
import { SHIPPING_FEE } from '@/lib/commerce/checkout-pricing';
import { categoryLabel, colorOf, findShop, shopHref } from '@/lib/shops';
import { formatPrice } from '@/lib/utils';

type Props = { params: Promise<{ id: string }> };

const load = cache(async (params: Props['params']) => {
  const { id } = await params;
  return getProduct(decodeURIComponent(id).slice(0, 200)).catch((error) => {
    if (error instanceof URIError) return null;
    throw error;
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await load(params);
  return product ? { title: product.title, description: product.description.slice(0, 160) } : { title: 'Product not found' };
}

export default async function ProductPage({ params }: Props) {
  const product = await load(params);
  if (!product) notFound();
  const related = await relatedProducts(product);
  const shop = findShop(product.shop);
  const details: [string, string][] = [
    ['Department', shop?.label ?? product.shop],
    ['Categories', product.categories.filter((c) => c !== product.shop).map(categoryLabel).join(', ')],
    ['Author', product.authors.join(', ')],
    ['Colours', product.colors.map((c) => colorOf(c).name).join(', ')],
    ['Sizes', product.sizes.join(', ').toUpperCase()],
    ['Sold per', product.unit ?? ''],
    ['Product number', product.id],
  ];

  return (
    <div className="wrap">
      <Breadcrumbs items={[...(shop ? [{ label: shop.label, href: shopHref(shop.slug) }] : []), { label: product.title }]} />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <Gallery images={product.images} title={product.title} />
        <div>
          <h1 className="text-2xl sm:text-3xl">{product.title}</h1>
          {product.authors.length > 0 && <p className="mt-1 text-muted">by {product.authors.join(', ')}</p>}
          {product.rating > 0 && (
            <p className="mt-3 flex items-center gap-2 text-sm">
              <span className="flex" aria-hidden>{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= Math.round(product.rating) ? 'fill-accent text-accent' : 'text-line'}`} />)}</span>
              <span>{product.rating} out of 5 <span className="text-muted">(catalogue rating)</span></span>
            </p>
          )}
          <Price product={product} className="mt-5 text-3xl" />
          <div className="mb-6 mt-2 flex items-center gap-2 border-b pb-6 text-sm">
            <Stock stock={product.stock} className="text-sm" />
            {product.stock > 5 && <span className="text-muted">{product.stock} available</span>}
          </div>
          <BuyBox product={product} />
          <ul className="mt-6 grid gap-3 rounded-lg bg-surface p-5 text-sm">
            <li className="flex gap-3"><Banknote className="h-5 w-5 shrink-0 text-accent-text" aria-hidden /> Cash on delivery available</li>
            <li className="flex gap-3"><Truck className="h-5 w-5 shrink-0 text-accent-text" aria-hidden /> {formatPrice(SHIPPING_FEE)} flat shipping per order</li>
            <li className="flex gap-3"><RotateCcw className="h-5 w-5 shrink-0 text-accent-text" aria-hidden /> Cancel in your account while the order is pending</li>
          </ul>
        </div>
      </div>
      <div className="mt-12 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="description">
          <h2 id="description" className="mb-3 text-xl">Description</h2>
          <p className="max-w-prose whitespace-pre-line leading-relaxed text-muted">{product.description}</p>
        </section>
        <section aria-labelledby="details">
          <h2 id="details" className="mb-3 text-xl">Details</h2>
          <dl className="panel divide-y text-sm">
            {details.filter(([, value]) => value).map(([label, value]) => <div key={label} className="flex gap-4 px-4 py-3"><dt className="w-32 shrink-0 text-muted">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>)}
          </dl>
        </section>
      </div>
      <div className="mt-14"><ProductRail title="Related products" products={related} href={shop && shopHref(shop.slug)} /></div>
    </div>
  );
}
