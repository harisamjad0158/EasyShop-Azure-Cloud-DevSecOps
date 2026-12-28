import { NextRequest, NextResponse } from 'next/server';

import { exportPersonalData } from '@/lib/account/personal-data';
import { apiError } from '@/lib/api/errors';
import { isAuthenticated } from '@/lib/auth/utils';
import dbConnect from '@/lib/db';

/** GET /api/auth/me/export: downloads everything that is stored about the signed-in customer. */
export async function GET(request: NextRequest) {
  try {
    const auth = await isAuthenticated(request);
    if (!auth) return apiError('Authentication required', 401);
    await dbConnect();
    const data = await exportPersonalData(auth.userId);
    if (!data) return apiError('Authentication required', 401);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="easyshop-my-data.json"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return apiError('Could not prepare your data', 500);
  }
}
