import Link from 'next/link';
import { redirect } from 'next/navigation';

import PrivacyActions from '@/components/account/PrivacyActions';
import { currentUser } from '@/lib/auth/current-user';
import User from '@/lib/models/user';

export const metadata = { title: 'Your data' };

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect('/login?redirect=/profile/privacy');
  const account = await User.findById(user.id).select('+password').lean<{ password?: string }>();
  return (
    <div className="space-y-6">
      <section className="panel space-y-3 p-6">
        <h1 className="text-2xl">Your data</h1>
        <p className="text-muted">The <Link href="/privacy" className="link">privacy notice</Link> explains what is stored, why and for how long.</p>
      </section>
      <PrivacyActions hasPassword={Boolean(account?.password)} />
    </div>
  );
}
