import { NextRequest, NextResponse } from 'next/server';

import { apiError } from '@/lib/api/errors';
import { requireAccount } from '@/lib/auth/account';
import { requireAuth } from '@/lib/auth/utils';
import { handleCartError } from '@/lib/commerce/cart-service';
import { quoteItems, quoteSchema } from '@/lib/commerce/quote';
import dbConnect from '@/lib/db';
import Cart from '@/lib/models/cart';

/**
 * POST /api/cart/merge: adds a guest cart to the signed-in customer's cart.
 * For a product in both carts the larger quantity wins, so repeating the
 * request (reload, second tab) never doubles anything.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    const parsed = quoteSchema.safeParse(await request.json());
    if (!parsed.success) return apiError('Invalid cart payload', 400);

    await dbConnect();
    await requireAccount(auth.userId);
    const cart = (await Cart.findOne({ user: auth.userId })) ?? new Cart({ user: auth.userId, items: [], total: 0 });
    const combined = new Map(
      cart.items.map((item) => [item.product, { productId: item.product, quantity: item.quantity, size: item.size, color: item.color }]),
    );
    for (const item of parsed.data.items) {
      const saved = combined.get(item.productId);
      combined.set(item.productId, {
        productId: item.productId,
        quantity: Math.max(item.quantity, saved?.quantity ?? 0),
        size: item.size ?? saved?.size,
        color: item.color ?? saved?.color,
      });
    }

    const quote = await quoteItems([...combined.values()].slice(0, 100));
    cart.items = quote.items
      .filter((line) => line.stock > 0)
      .map(({ productId, quantity, price, size, color }) => ({
        product: productId, quantity, price, ...(size ? { size } : {}), ...(color ? { color } : {}),
      }));
    await cart.save();
    return NextResponse.json(quote, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: unknown) {
    return handleCartError(error);
  }
}
