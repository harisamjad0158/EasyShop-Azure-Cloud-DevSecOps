import User from '@/lib/models/user';

/**
 * The account of a session must still exist. A session on another device stays valid after the account was deleted,
 * and must not store new personal data. Call this after dbConnect().
 */
export async function requireAccount(userId: string) {
  if (!(await User.exists({ _id: userId }))) throw new Error('Authentication required');
}
