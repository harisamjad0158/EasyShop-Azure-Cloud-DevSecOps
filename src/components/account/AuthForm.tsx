'use client';

import Link from 'next/link';
import { useState } from 'react';

import Notice from '@/components/ui/Notice';
import { api } from '@/lib/utils';

type Props = { mode: 'login' | 'register'; redirect: string };

export default function AuthForm({ mode, redirect }: Props) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const register = mode === 'register';

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (register && data.password !== data.confirm) return setError('The two passwords are different');
    setBusy(true);
    setError(undefined);
    try {
      await api(`/api/auth/${mode}`, {
        body: { ...(register ? { name: data.name } : {}), email: data.email, password: data.password },
      });
      // A full page load, so every part of the page starts with the new session.
      window.location.assign(redirect);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Please try again');
      setBusy(false);
    }
  }

  const other = `/${register ? 'login' : 'register'}${redirect === '/' ? '' : `?redirect=${encodeURIComponent(redirect)}`}`;
  return (
    <form method="post" onSubmit={submit} className="space-y-4" data-testid={`${mode}-form`}>
      {error && <Notice tone="error">{error}</Notice>}
      {register && <label className="block text-sm font-medium">Full name<input className="field mt-1.5" name="name" autoComplete="name" required maxLength={100} /></label>}
      <label className="block text-sm font-medium">Email<input className="field mt-1.5" name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label className="block text-sm font-medium">Password
        <input className="field mt-1.5" name="password" type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : 1} maxLength={72} aria-describedby={register ? 'password-rule' : undefined} />
      </label>
      {register && <p id="password-rule" className="-mt-2 text-xs text-muted">At least 8 characters</p>}
      {register && <label className="block text-sm font-medium">Repeat password<input className="field mt-1.5" name="confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" required /></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#FFC400]" checked={visible} onChange={(event) => setVisible(event.target.checked)} /> Show password</label>
      <button type="submit" className="btn-accent h-12 w-full text-base" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      {register && <p className="text-center text-sm text-muted">The <Link href="/privacy" className="link">privacy notice</Link> explains which data is stored.</p>}
      <p className="text-center text-sm text-muted">{register ? 'Already have an account?' : 'New to EasyShop?'} <Link href={other} className="link">{register ? 'Sign in' : 'Create an account'}</Link></p>
    </form>
  );
}
