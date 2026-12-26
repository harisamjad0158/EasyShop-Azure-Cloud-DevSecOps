import 'server-only';

import { cookies } from 'next/headers';
import { cache } from 'react';

import { SESSION_COOKIE } from '@/lib/auth/session';
import { verifyToken } from '@/lib/auth/utils';
import dbConnect from '@/lib/db';
import User from '@/lib/models/user';
import type { SessionUser } from '@/types/product';

/** The signed-in customer for server components, or null. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? await verifyToken(token) : null;
  if (!session) return null;
  try {
    await dbConnect();
    const user = await User.findById(session.userId).select('name email avatar').lean<{ _id: unknown; name: string; email: string; avatar?: string }>();
    return user ? { id: String(user._id), name: user.name, email: user.email, avatar: user.avatar } : null;
  } catch {
    return null;
  }
});
