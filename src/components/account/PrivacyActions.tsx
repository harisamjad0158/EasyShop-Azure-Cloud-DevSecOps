'use client';

import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';

import Notice from '@/components/ui/Notice';
import { api } from '@/lib/utils';

export default function PrivacyActions({ hasPassword }: { hasPassword: boolean }) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <section className="panel space-y-4 p-6">
        <h2 className="text-lg">Download your data</h2>
        <p className="text-muted">A JSON file with your profile, addresses, wishlist, cart and orders.</p>
        <a href="/api/auth/me/export" download className="btn-line" data-testid="export-data"><Download className="h-4 w-4" aria-hidden /> Download my data</a>
      </section>
      <section className="panel space-y-4 p-6">
        <h2 className="text-lg">Delete your account</h2>
        <p className="text-muted">
          This deletes your profile, cart and wishlist. Unpaid open orders are cancelled. Your name, address and contact details are removed from
          your past orders. This cannot be undone.
        </p>
        <form
          className="max-w-md space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
            setBusy(true);
            setError(undefined);
            try {
              await api('/api/auth/me', { method: 'DELETE', body: { email: data.email, ...(hasPassword ? { password: data.password } : {}) } });
              window.location.assign('/');
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : 'Please try again');
              setBusy(false);
            }
          }}
        >
          {error && <Notice tone="error">{error}</Notice>}
          <label className="block text-sm font-medium">Your email address, to confirm<input className="field mt-1.5" name="email" type="email" required maxLength={254} autoComplete="off" /></label>
          {hasPassword && <label className="block text-sm font-medium">Password<input className="field mt-1.5" name="password" type="password" required autoComplete="current-password" /></label>}
          <button type="submit" className="btn-line" disabled={busy} data-testid="delete-account"><Trash2 className="h-4 w-4" aria-hidden /> {busy ? 'Please wait…' : 'Delete my account'}</button>
        </form>
      </section>
    </>
  );
}
