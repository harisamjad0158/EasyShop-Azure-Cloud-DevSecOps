import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { apiError } from '@/lib/api/errors';
import { clientAddress, loginRetryAfter, recordLoginFailure } from '@/lib/auth/login-limiter';
import { isAuthenticated } from '@/lib/auth/utils';
import dbConnect from '@/lib/db';
import User from '@/lib/models/user';
import { registerSchema } from '@/lib/validation/auth';

const schema = z.strictObject({
  currentPassword: z.string().max(200).optional(),
  newPassword: registerSchema.shape.password,
});

/** POST /api/auth/password: changes the password; the current one is required if there is one. */
export async function POST(request: NextRequest) {
  try {
    const auth = await isAuthenticated(request);
    if (!auth) return apiError('Authentication required', 401);
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return apiError('The new password must have 8 to 72 characters', 400);

    await dbConnect();
    const user = await User.findById(auth.userId).select('+password +googleSub');
    if (!user) return apiError('Authentication required', 401);

    const address = clientAddress(request.headers);
    if (loginRetryAfter(address, user.email) > 0) return apiError('Too many attempts. Please try again later.', 429);
    if (user.password && !(await user.matchPassword(parsed.data.currentPassword ?? ''))) {
      recordLoginFailure(address, user.email);
      return apiError('The current password is not correct', 403);
    }
    user.password = parsed.data.newPassword;
    await user.save();
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return error instanceof SyntaxError ? apiError('Invalid JSON payload', 400) : apiError('Could not change the password', 500);
  }
}
