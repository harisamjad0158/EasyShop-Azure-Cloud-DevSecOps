import { NextRequest, NextResponse } from 'next/server';

import { handleApiError } from '@/lib/api/errors';
import { suggestProducts } from '@/lib/catalog';

/** GET /api/products/suggest?q=: up to six title matches for the search box. */
export async function GET(request: NextRequest) {
  try {
    const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 100);
    return NextResponse.json({ products: q.length < 2 ? [] : await suggestProducts(q) });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
