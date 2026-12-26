import { Banknote, Heart, PackageCheck } from 'lucide-react';

import { isGoogleConfigured } from '@/lib/auth/google';
import { safeRedirect } from '@/lib/auth/redirect';

import AuthForm from './AuthForm';
import GoogleButton from './GoogleButton';

const REASONS = [
  { icon: PackageCheck, text: 'Follow and cancel your orders' },
  { icon: Heart, text: 'Keep cart and wishlist on every device' },
  { icon: Banknote, text: 'Pay in cash on delivery' },
];

type Props = { mode: 'login' | 'register'; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AuthPage({ mode, searchParams }: Props) {
  const params = await searchParams;
  const text = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : undefined);
  const redirect = safeRedirect(text('redirect'));
  return (
    <div className="wrap py-10">
      <div className="panel mx-auto grid max-w-4xl overflow-hidden md:grid-cols-[1fr_1.2fr]">
        <aside className="hidden flex-col justify-center gap-6 bg-bar p-10 text-white md:flex">
          <p className="text-2xl font-semibold leading-snug">One account for everything you buy</p>
          <ul className="space-y-4">{REASONS.map(({ icon: Icon, text: reason }) => <li key={reason} className="flex gap-3"><Icon className="h-5 w-5 shrink-0 text-accent" aria-hidden /> {reason}</li>)}</ul>
        </aside>
        <div className="space-y-6 p-6 sm:p-10">
          <h1 className="text-2xl">{mode === 'login' ? 'Sign in' : 'Create your account'}</h1>
          <GoogleButton intent={mode} enabled={isGoogleConfigured()} redirect={redirect} error={text('error')} />
          <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or with your email</p>
          <AuthForm mode={mode} redirect={redirect} />
        </div>
      </div>
    </div>
  );
}
