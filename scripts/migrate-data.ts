/**
 * Imports the original EasyShop catalogue (.db/db.json) into MongoDB.
 *
 *   node scripts/migrate-data.ts        (Node 24 runs TypeScript directly)
 *
 * - Safe to rerun: products are upserted by their catalogue id. Catalogue
 *   fields are refreshed; live stock (`amount`) is only set on first import.
 * - Never deletes anything.
 * - The `users` section of the source is NOT imported (personal data).
 * - Exits with a non-zero code on any problem, so the app does not start on an
 *   incomplete catalogue.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';

type SourceProduct = {
  id: string; title: string; description: string; price: number; amount: number;
  shop_category: string; categories: string[]; image: string[]; rating: number;
  unit_of_measure: string; oldPrice?: number; colors?: string[]; sizes?: string[]; authors?: string[];
};

/** Keeps every source id; a repeated id gets the suffix -2, -3 … in file order. */
function catalogueIds(ids: string[]): string[] {
  const taken = new Set(ids);
  const seen = new Set<string>();
  return ids.map((id) => {
    if (!seen.has(id)) {
      seen.add(id);
      return id;
    }
    let n = 2;
    while (taken.has(`${id}-${n}`)) n += 1;
    taken.add(`${id}-${n}`);
    return `${id}-${n}`;
  });
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');

  const file = process.env.SEED_FILE ?? path.join(process.cwd(), '.db', 'db.json');
  const source = (JSON.parse(await readFile(file, 'utf8')) as { products: SourceProduct[] }).products;
  if (!Array.isArray(source) || source.length === 0) throw new Error('The source catalogue is empty');
  const ids = catalogueIds(source.map((product) => product.id));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
  const products = mongoose.connection.collection('products');
  await products.createIndex({ originalId: 1 }, { unique: true });

  const before = await products.countDocuments();
  const now = new Date();
  const result = await products.bulkWrite(
    source.map(({ id, amount, ...fields }, index) => ({
      updateOne: {
        filter: { originalId: ids[index] },
        update: {
          $set: { ...fields, sourceId: id, sourceIndex: index, updatedAt: now },
          $setOnInsert: { amount, sales: 0, createdAt: now },
        },
        upsert: true,
      },
    })),
  );

  // Verify field by field that nothing of the source is missing.
  const stored = new Map(
    (await products.find({ originalId: { $in: ids } }).toArray()).map((doc) => [doc.originalId as string, doc]),
  );
  const wrong = source.filter(({ id, amount, ...fields }, index) => {
    const doc = stored.get(ids[index]);
    return !doc || doc.sourceId !== id || !Number.isInteger(doc.amount) || !Number.isInteger(amount) ||
      Object.entries(fields).some(([key, value]) => JSON.stringify(doc[key]) !== JSON.stringify(value));
  });

  console.log(JSON.stringify({
    sourceProducts: source.length,
    productsBefore: before,
    inserted: result.upsertedCount,
    alreadyPresent: result.matchedCount,
    productsAfter: await products.countDocuments(),
    verified: source.length - wrong.length,
    renamedDuplicateIds: ids.filter((id, index) => id !== source[index].id),
    usersImported: 0,
  }));
  if (wrong.length > 0) throw new Error(`${wrong.length} source products are missing or different`);
}

main()
  .catch((error: unknown) => {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
