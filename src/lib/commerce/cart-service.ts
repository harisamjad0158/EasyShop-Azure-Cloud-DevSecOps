import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { existingImages } from '@/lib/images';
import Product from '@/lib/models/product';
import type { ICart } from '@/lib/models/cart';
import { apiError } from '@/lib/api/errors';
import { calculateTotal } from '@/lib/commerce/pricing';

export function handleCartError(error: unknown) {
  if (
    error instanceof Error &&
    error.message === 'Authentication required'
  ) {
    return apiError('Authentication required', 401);
  }

  if (error instanceof SyntaxError) {
    return apiError('Invalid JSON payload', 400);
  }

  if (
    error instanceof mongoose.Error.VersionError ||
    (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    )
  ) {
    return apiError(
      'Cart changed. Refresh and retry.',
      409,
    );
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return apiError('Invalid cart data', 400);
  }

  return apiError('Internal Server Error', 500);
}

export async function populatedCartResponse(
  cart: mongoose.HydratedDocument<ICart>,
) {
  const ids = cart.items.map(item => item.product);

  const products = ids.length
    ? await Product.find({
        originalId: { $in: ids },
      })
    : [];

  const items = cart.items.map(item => {
    const product = products.find(
      product => product.originalId === item.product,
    );

    return {
      quantity: item.quantity,
      price: item.price,
      size: item.size,
      color: item.color,
      product: product
        ? {
            _id: product._id,
            originalId: product.originalId,
            title: product.title,
            price: product.price,
            image: existingImages(product.image),
            amount: product.amount,
            shop_category: product.shop_category,
          }
        : null,
    };
  });

  return NextResponse.json({
    ...cart.toObject(),
    items,
    total: calculateTotal(cart.items),
  });
}
