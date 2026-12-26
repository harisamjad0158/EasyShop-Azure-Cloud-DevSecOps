import { redirect } from 'next/navigation';

import { PasswordForm } from '@/components/account/ProfileForm';
import { currentUser } from '@/lib/auth/current-user';
import User from '@/lib/models/user';

export const metadata = { title: 'Password' };

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect('/login?redirect=/profile/change-password');
  const account = await User.findById(user.id).select('+password').lean<{ password?: string }>();
  return (
    <section className="panel space-y-5 p-6">
      <h1 className="text-2xl">Password</h1>
      <PasswordForm hasPassword={Boolean(account?.password)} />
    </section>
  );
}
