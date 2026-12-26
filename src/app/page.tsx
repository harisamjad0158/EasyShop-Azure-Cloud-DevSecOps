import { ArrowRight, Banknote, Heart, RotateCcw, Scale } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import Hero from '@/components/home/Hero';
import ProductImage from '@/components/product/ProductImage';
import ProductRail from '@/components/product/ProductRail';
import { getHome, getMenu } from '@/lib/catalog';
import { findShop, shopHref } from '@/lib/shops';
import { cn } from '@/lib/utils';

const SERVICES = [
  { icon: Banknote, title: 'Cash on delivery', text: 'Pay when the order reaches you' },
  { icon: RotateCcw, title: 'Cancel open orders', text: 'In your account, until we prepare them' },
  { icon: Heart, title: 'Wishlist', text: 'Saved to your account on every device' },
  { icon: Scale, title: 'Compare', text: 'Up to four products side by side' },
];

const PROMOS = [
  { shop: 'clothing', title: 'Smart wear for every day', image: '/clothingImages/blazer1.png', tone: 'bg-[#1d3a6b] text-white' },
  { shop: 'makeup', title: 'Colour for eyes, lips and face', image: '/makeupImages/makeup4.png', tone: 'bg-[#7a2f45] text-white' },
  { shop: 'bags', title: 'Bags that go with everything', image: '/bagsImages/bag2.png', tone: 'bg-[#FFC400] text-[#1F2937]' },
  { shop: 'books', title: 'Stories for long evenings', image: '/books/book14.png', tone: 'bg-[#1f5a43] text-white' },
];

export default async function HomePage() {
  const [home, menu] = await Promise.all([getHome(), getMenu()]);
  return (
    <>
      <div className="wrap space-y-5 pt-5">
        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <Hero />
          <Link href="/offers" className="group relative hidden flex-col justify-between overflow-hidden rounded-lg bg-accent p-7 text-[#1F2937] lg:flex">
            <div>
              <h2 className="text-3xl font-bold leading-tight">Lower prices, right now</h2>
              <p className="mt-2">Every product with a reduced price, in one list.</p>
              <span className="mt-4 inline-flex items-center gap-2 font-semibold underline-offset-4 group-hover:underline">See offers <ArrowRight className="h-4 w-4" aria-hidden /></span>
            </div>
            {home.offers[0] && (
              <span className="relative mx-auto mt-6 block h-40 w-40 overflow-hidden rounded-full bg-white"><ProductImage src={home.offers[0].images[0]} alt="" sizes="160px" className="p-4 transition-transform duration-300 group-hover:scale-105" /></span>
            )}
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {SERVICES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col items-center gap-1 rounded-lg bg-surface px-3 py-5 text-center">
              <Icon className="mb-1 h-7 w-7 text-accent-text" strokeWidth={1.6} aria-hidden />
              <p className="font-semibold">{title}</p>
              <p className="text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-10 bg-surface py-10">
        <div className="wrap grid gap-8 lg:grid-cols-[17rem_1fr]">
          <section aria-labelledby="departments-title" className="min-w-0">
            <h2 id="departments-title" className="mb-4 text-xl sm:text-2xl">Shop by category</h2>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
              {menu.map((entry) => {
                const shop = findShop(entry.slug)!;
                return (
                  <li key={entry.slug}>
                    <Link href={shopHref(entry.slug)} className="panel flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors hover:border-accent">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white"><Image src={shop.icon} alt="" width={20} height={20} className="h-5 w-5 object-contain" /></span>
                      <span className="min-w-0 flex-1 truncate">{shop.label}</span>
                      <span className="text-xs text-muted tabular-nums" aria-label={`${entry.total} products`}>{entry.total}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          <ProductRail title="Featured products" note="The best rated of every department" products={home.featured} href="/search" />
        </div>
      </div>

      <div className="wrap mt-10 space-y-12">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROMOS.map((promo) => (
            <li key={promo.shop}>
              <Link href={shopHref(promo.shop)} className={cn('group relative flex h-60 flex-col overflow-hidden rounded-lg p-6', promo.tone)}>
                <span className="max-w-[12rem] text-xl font-semibold leading-snug">{promo.title}</span>
                <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 group-hover:underline">Shop {findShop(promo.shop)!.label.toLowerCase()} <ArrowRight className="h-4 w-4" aria-hidden /></span>
                <span className="absolute -bottom-6 -right-6 h-40 w-40 overflow-hidden rounded-full bg-white"><ProductImage src={promo.image} alt="" sizes="160px" className="p-4 transition-transform duration-300 group-hover:scale-105" /></span>
              </Link>
            </li>
          ))}
        </ul>
        <ProductRail title="Best sellers" note="Most ordered in this shop" products={home.sellers} />
        <ProductRail title="Offers" note="Reduced from their previous price" products={home.offers} href="/offers" />
        <ProductRail title="New arrivals" note="The latest additions to each department" products={home.latest} href="/search?sort=newest" />
        <ProductRail title="Electronics" products={home.electronics} href="/shops/gadgets" />
        <ProductRail title="Clothing" products={home.clothing} href="/shops/clothing" />
        <ProductRail title="Furniture" products={home.furniture} href="/shops/furniture" />
        <ProductRail title="Grocery" products={home.grocery} href="/shops/grocery" />
      </div>
    </>
  );
}
