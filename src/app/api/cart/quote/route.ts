import { NextRequest, NextResponse } from 'next/server';

import { apiError } from '@/lib/api/errors';
import { handleCartError } from '@/lib/commerce/cart-service';
import { quoteItems, quoteSchema } from '@/lib/commerce/quote';
import dbConnect from '@/lib/db';

/** POST /api/cart/quote: current prices, stock and totals for a cart (guests too). */
export async function POST(request: NextRequest) {
  try {
    const parsed = quoteSchema.safeParse(await request.json());
    if (!parsed.success) return apiError('Invalid cart payload', 400);
    await dbConnect();
    return NextResponse.json(await quoteItems(parsed.data.items), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: unknown) {
    return handleCartError(error);
  }
}
