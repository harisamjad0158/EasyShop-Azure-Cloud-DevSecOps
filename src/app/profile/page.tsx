import Image from 'next/image';
import { redirect } from 'next/navigation';

import { GoogleMark } from '@/components/account/GoogleButton';
import { ProfileForm } from '@/components/account/ProfileForm';
import Notice from '@/components/ui/Notice';
import { currentUser } from '@/lib/auth/current-user';
import { isGoogleConfigured } from '@/lib/auth/google';
import { googleErrorMessage } from '@/lib/auth/google-errors';
import User from '@/lib/models/user';

export const metadata = { title: 'Profile' };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await currentUser();
  if (!user) redirect('/login?redirect=/profile');
  const account = await User.findById(user.id).select('+googleSub').lean<{ googleSub?: string }>();
  const google = (await searchParams).google;
  const error = typeof google === 'string' ? googleErrorMessage(google) : undefined;
  return (
    <div className="space-y-6">
      <section className="panel space-y-5 p-6">
        <div className="flex items-center gap-4">
          {user.avatar && <Image src={user.avatar} alt="" width={56} height={56} className="h-14 w-14 rounded-full" />}
          <h1 className="text-2xl">Profile</h1>
        </div>
        <ProfileForm name={user.name} email={user.email} />
      </section>
      <section className="panel space-y-3 p-6">
        <h2 className="text-lg">Google sign-in</h2>
        {google === 'linked' && <Notice tone="success">Your Google account is linked</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        {account?.googleSub ? <p className="text-muted">You can sign in to this account with Google.</p>
          : isGoogleConfigured() ? (
            <form method="post" action="/api/auth/google/start">
              <input type="hidden" name="intent" value="link" />
              <button type="submit" className="btn-line" data-testid="link-google"><GoogleMark /> Link Google account</button>
            </form>
          ) : <p className="text-muted">Google sign-in is not set up on this server yet.</p>}
      </section>
    </div>
  );
}
