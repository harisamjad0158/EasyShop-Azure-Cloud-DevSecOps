import 'server-only';

import type { PipelineStage } from 'mongoose';

import dbConnect from '@/lib/db';
import Order from '@/lib/models/order';
import ProductModel from '@/lib/models/product';
import { existingImages } from '@/lib/images';
import { COLORS, SHOPS, findShop } from '@/lib/shops';
import { escapeRegex } from '@/lib/validation/product';
import type { Product } from '@/types/product';

type Doc = {
  originalId: string; title: string; description: string; price: number; oldPrice?: number;
  categories?: string[]; image?: string[]; rating?: number; amount: number; shop_category: string;
  unit_of_measure?: string; colors?: string[]; sizes?: string[]; authors?: string[];
};

export const toProduct = (doc: Doc): Product => ({
  id: doc.originalId,
  title: doc.title,
  description: doc.description,
  price: doc.price,
  ...(doc.oldPrice && doc.oldPrice > doc.price ? { oldPrice: doc.oldPrice } : {}),
  categories: doc.categories ?? [],
  images: existingImages(doc.image),
  rating: doc.rating ?? 0,
  stock: doc.amount,
  shop: doc.shop_category,
  unit: doc.unit_of_measure,
  colors: doc.colors ?? [],
  sizes: doc.sizes ?? [],
  authors: doc.authors ?? [],
});

const many = (docs: unknown) => (docs as Doc[]).map(toProduct);

export const PAGE_SIZE = 24;

export const SORTS = {
  relevance: 'Featured',
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  rating: 'Rating',
  title: 'Name: A to Z',
} as const;
export type Sort = keyof typeof SORTS;

const SORT_FIELDS: Record<Exclude<Sort, 'relevance'>, Record<string, 1 | -1>> = {
  newest: { sourceIndex: -1 },
  'price-asc': { price: 1, _id: 1 },
  'price-desc': { price: -1, _id: 1 },
  rating: { rating: -1, _id: 1 },
  title: { title: 1, _id: 1 },
};

export type ListQuery = {
  q?: string; shop?: string; category?: string; colors: string[];
  min?: number; max?: number; inStock: boolean; onSale: boolean; sort: Sort; page: number;
};

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
const price = (value: string | undefined) => {
  const n = Number(value);
  return value && Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : undefined;
};

/** Reads list settings from the address; anything invalid is ignored. */
export function readListQuery(params: Params, scope: { shop?: string; category?: string } = {}): ListQuery {
  const sort = one(params.sort) ?? '';
  const page = Number(one(params.page));
  const names = [params.color ?? []].flat().map((name) => name.toLowerCase());
  return {
    q: one(params.q)?.slice(0, 100),
    shop: scope.shop ?? (findShop(one(params.shop) ?? '') ? one(params.shop) : undefined),
    category: scope.category,
    colors: COLORS.filter((color) => names.includes(color.name.toLowerCase())).map((color) => color.name),
    min: price(one(params.min)),
    max: price(one(params.max)),
    inStock: one(params.stock) === '1',
    onSale: one(params.sale) === '1',
    sort: sort in SORTS ? (sort as Sort) : 'relevance',
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  };
}

const onSaleFilter = { $expr: { $gt: ['$oldPrice', '$price'] } };

export async function listProducts(query: ListQuery) {
  await dbConnect();
  const scope: Record<string, unknown> = {};
  if (query.shop) scope.shop_category = query.shop;
  if (query.category) scope.categories = query.category;
  const text = query.q ? new RegExp(escapeRegex(query.q), 'i') : undefined;
  if (text) scope.$or = [{ title: text }, { categories: text }, { authors: text }, { description: text }];
  if (query.onSale) Object.assign(scope, onSaleFilter);

  const match: Record<string, unknown> = { ...scope };
  if (query.colors.length) {
    match.colors = { $in: COLORS.filter((color) => query.colors.includes(color.name)).flatMap((color) => color.values) };
  }
  if (query.min !== undefined || query.max !== undefined) {
    match.price = { ...(query.min !== undefined ? { $gte: query.min } : {}), ...(query.max !== undefined ? { $lte: query.max } : {}) };
  }
  if (query.inStock) match.amount = { $gt: 0 };

  // "Featured": title matches first when searching, then the original rating.
  const order: PipelineStage[] = query.sort === 'relevance'
    ? [
        { $addFields: { hit: text ? { $cond: [{ $regexMatch: { input: '$title', regex: text } }, 0, 1] } : 0 } },
        { $sort: { hit: 1, rating: -1, sourceIndex: 1 } },
      ]
    : [{ $sort: SORT_FIELDS[query.sort] }];

  const [docs, total, colors, prices] = await Promise.all([
    ProductModel.aggregate([{ $match: match }, ...order, { $skip: (query.page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }]),
    ProductModel.countDocuments(match),
    ProductModel.distinct('colors', scope) as unknown as Promise<string[]>,
    ProductModel.aggregate([{ $match: scope }, { $group: { _id: null, max: { $max: '$price' } } }]),
  ]);
  return {
    products: many(docs),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    colors: COLORS.filter((color) => color.values.some((value) => colors.includes(value))),
    maxPrice: Math.ceil(prices[0]?.max ?? 0),
  };
}

export async function getProduct(id: string): Promise<Product | null> {
  await dbConnect();
  const doc = await ProductModel.findOne({ originalId: id }).lean();
  return doc ? toProduct(doc as unknown as Doc) : null;
}

export async function getProducts(ids: string[]): Promise<Product[]> {
  await dbConnect();
  const found = many(await ProductModel.find({ originalId: { $in: ids.slice(0, 100) } }).lean());
  return ids.flatMap((id) => found.find((product) => product.id === id) ?? []);
}

export async function suggestProducts(q: string): Promise<Product[]> {
  await dbConnect();
  return many(await ProductModel.find({ title: new RegExp(escapeRegex(q), 'i') }).sort({ rating: -1, _id: 1 }).limit(6).lean());
}

/** Same department, most shared categories first. */
export async function relatedProducts(product: Product, limit = 10): Promise<Product[]> {
  await dbConnect();
  return many(await ProductModel.aggregate([
    { $match: { shop_category: product.shop, originalId: { $ne: product.id }, amount: { $gt: 0 } } },
    { $addFields: { shared: { $size: { $setIntersection: ['$categories', product.categories] } } } },
    { $sort: { shared: -1, rating: -1, _id: 1 } },
    { $limit: limit },
  ]));
}

export type MenuShop = { slug: string; total: number; categories: { value: string; count: number }[] };

let menu: { value: MenuShop[]; expires: number } | undefined;

/** Departments with their categories and product counts (cached for a minute). */
export async function getMenu(): Promise<MenuShop[]> {
  if (menu && menu.expires > Date.now()) return menu.value;
  await dbConnect();
  const [categories, totals] = await Promise.all([
    ProductModel.aggregate([
      { $unwind: '$categories' },
      { $group: { _id: { shop: '$shop_category', category: '$categories' }, count: { $sum: 1 } } },
      { $sort: { count: -1, '_id.category': 1 } },
    ]),
    ProductModel.aggregate([{ $group: { _id: '$shop_category', count: { $sum: 1 } } }]),
  ]);
  const value = SHOPS.map(({ slug }) => ({
    slug,
    total: (totals.find((row) => row._id === slug)?.count as number) ?? 0,
    // A category named like its own department ("gadgets" in gadgets) says nothing.
    categories: categories
      .filter((row) => row._id.shop === slug && row._id.category !== slug)
      .map((row) => ({ value: row._id.category as string, count: row.count as number })),
  }));
  if (value.some((shop) => shop.total > 0)) menu = { value, expires: Date.now() + 60_000 };
  return value;
}

/** Products really ordered in this shop, most units first. Empty until there are orders. */
async function bestSellers(limit: number): Promise<Product[]> {
  const rows = await Order.aggregate([
    { $match: { status: { $ne: 'cancelled' } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.product', units: { $sum: '$items.quantity' } } },
    { $sort: { units: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return getProducts(rows.map((row) => row._id as string));
}

const pick = (filter: Record<string, unknown>, sort: Record<string, 1 | -1>, limit: number) =>
  ProductModel.find(filter).sort(sort).limit(limit).lean().then(many);

export async function getHome() {
  await dbConnect();
  const available = { amount: { $gt: 0 } };
  const topRated = { rating: -1, sourceIndex: 1 } as const;
  const [featured, sellers, offers, latest, electronics, clothing, furniture, grocery] = await Promise.all([
    ProductModel.aggregate([
      { $match: available },
      { $sort: { rating: -1, sourceIndex: 1 } },
      { $group: { _id: '$shop_category', items: { $firstN: { input: '$$ROOT', n: 2 } } } },
      { $sort: { _id: 1 } },
    ]).then((rows) => {
      const groups = rows.map((row) => many(row.items));
      // Alternate the departments: first of each, then second of each.
      return [0, 1].flatMap((n) => groups.flatMap((group) => group[n] ?? []));
    }),
    bestSellers(10),
    pick({ ...available, ...onSaleFilter }, topRated, 10),
    ProductModel.aggregate([
      { $match: available },
      { $sort: { sourceIndex: -1 } },
      { $group: { _id: '$shop_category', items: { $firstN: { input: '$$ROOT', n: 2 } } } },
      { $sort: { _id: -1 } },
    ]).then((rows) => rows.flatMap((row) => many(row.items))),
    pick({ ...available, shop_category: 'gadgets' }, topRated, 10),
    pick({ ...available, shop_category: 'clothing' }, topRated, 10),
    pick({ ...available, shop_category: 'furniture' }, topRated, 10),
    pick({ ...available, shop_category: 'grocery', image: { $regex: /./ } }, topRated, 10),
  ]);
  return { featured, sellers: sellers.length >= 4 ? sellers : [], offers, latest, electronics, clothing, furniture, grocery };
}
