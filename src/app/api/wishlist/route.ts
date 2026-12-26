import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { apiError } from '@/lib/api/errors';
import { requireAuth } from '@/lib/auth/utils';
import { handleCartError } from '@/lib/commerce/cart-service';
import dbConnect from '@/lib/db';
import Product from '@/lib/models/product';
import User from '@/lib/models/user';
import { productIdSchema } from '@/lib/validation/commerce';

const bodySchema = z.strictObject({ productIds: z.array(productIdSchema).min(1).max(100) });

const respond = (user: { wishlist?: string[] } | null) =>
  user
    ? NextResponse.json({ productIds: user.wishlist ?? [] }, { headers: { 'Cache-Control': 'no-store' } })
    : apiError('Authentication required', 401);

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    await dbConnect();
    return respond(await User.findById(auth.userId).select('wishlist').lean());
  } catch (error: unknown) {
    return handleCartError(error);
  }
}

/** Adds products (one from a heart button, several when a guest signs in). */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return apiError('Invalid wishlist payload', 400);
    await dbConnect();
    const known: string[] = await Product.distinct('originalId', { originalId: { $in: parsed.data.productIds } });
    if (known.length === 0) return apiError('Product not found', 404);
    const current = await User.findById(auth.userId).select('wishlist').lean<{ wishlist?: string[] }>();
    if (new Set([...(current?.wishlist ?? []), ...known]).size > 100) return apiError('Your wishlist is full', 409);
    return respond(await User.findByIdAndUpdate(
      auth.userId,
      { $addToSet: { wishlist: { $each: known } } },
      { returnDocument: 'after' },
    ).select('wishlist').lean());
  } catch (error: unknown) {
    return handleCartError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    const id = productIdSchema.safeParse(request.nextUrl.searchParams.get('productId'));
    if (!id.success) return apiError('Invalid product identifier', 400);
    await dbConnect();
    return respond(await User.findByIdAndUpdate(
      auth.userId,
      { $pull: { wishlist: id.data } },
      { returnDocument: 'after' },
    ).select('wishlist').lean());
  } catch (error: unknown) {
    return handleCartError(error);
  }
}
