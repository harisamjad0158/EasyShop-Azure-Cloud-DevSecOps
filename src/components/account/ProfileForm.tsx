'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import Notice from '@/components/ui/Notice';
import { useAppDispatch, useAppSelector } from '@/lib/state/hooks';
import { setUser } from '@/lib/state/store';
import { api } from '@/lib/utils';

type Result = { tone: 'error' | 'success'; text: string };
const failed = (reason: unknown): Result => ({ tone: 'error', text: reason instanceof Error ? reason.message : 'Please try again' });

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [result, setResult] = useState<Result>();
  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const next = String(new FormData(event.currentTarget).get('name')).trim();
        try {
          await api('/api/auth/me', { method: 'PATCH', body: { name: next } });
          if (user) dispatch(setUser({ ...user, name: next }));
          setResult({ tone: 'success', text: 'Your name was saved' });
        } catch (reason) {
          setResult(failed(reason));
        }
      }}
    >
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <label className="block text-sm font-medium">Full name<input className="field mt-1.5" name="name" defaultValue={name} required minLength={2} maxLength={60} autoComplete="name" /></label>
      <label className="block text-sm font-medium">Email<input className="field mt-1.5 opacity-70" value={email} readOnly aria-describedby="email-note" /></label>
      <p id="email-note" className="text-xs text-muted">The email address identifies your account and cannot be changed.</p>
      <button type="submit" className="btn-accent">Save</button>
    </form>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter();
  const [result, setResult] = useState<Result>();
  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
        if (data.next !== data.confirm) return setResult({ tone: 'error', text: 'The two new passwords are different' });
        try {
          await api('/api/auth/password', { body: { ...(hasPassword ? { currentPassword: data.current } : {}), newPassword: data.next } });
          form.reset();
          setResult({ tone: 'success', text: 'Your password was changed' });
          router.refresh();
        } catch (reason) {
          setResult(failed(reason));
        }
      }}
    >
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      {hasPassword && <label className="block text-sm font-medium">Current password<input className="field mt-1.5" name="current" type="password" required autoComplete="current-password" /></label>}
      <label className="block text-sm font-medium">New password<input className="field mt-1.5" name="next" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
      <label className="block text-sm font-medium">Repeat new password<input className="field mt-1.5" name="confirm" type="password" required autoComplete="new-password" /></label>
      <button type="submit" className="btn-accent">{hasPassword ? 'Change password' : 'Set password'}</button>
    </form>
  );
}
