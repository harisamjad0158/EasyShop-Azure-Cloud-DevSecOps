import type { Metadata } from 'next';
import Link from 'next/link';

import Breadcrumbs from '@/components/ui/Breadcrumbs';

export const metadata: Metadata = { title: 'Privacy' };

const STORED = [
  { what: 'Account: name, email, password as a hash, Google account id and picture if you use Google, wishlist', why: 'To give you an account', time: 'Until you delete the account' },
  { what: 'Cart of a signed-in customer', why: 'To show it on all your devices', time: '90 days after the last change' },
  { what: 'Orders: products, price, name, addresses, email, phone, payment status and PayPal numbers', why: 'To process the order', time: 'Name, addresses and contact details: 365 days after a delivered or cancelled order last changed, or until you delete the account' },
  { what: 'Network address, in memory only, when someone signs in or registers', why: 'To slow down password guessing', time: '15 minutes, or until the server restarts' },
  { what: 'Backups of the database', why: 'To repair the shop after a failure', time: 'Daily copies: 7 days. Copies made by hand: until the operator deletes them' },
];

const BROWSER = [
  { name: 'token', kind: 'Cookie', use: 'Keeps you signed in, for up to 30 days' },
  { name: 'es_google_oauth', kind: 'Cookie', use: 'Protects the sign-in with Google, for 10 minutes' },
  { name: 'easyshop.cart.v1, easyshop.wishlist.v1, easyshop.compare.v1', kind: 'Browser storage', use: 'Your cart, wishlist and comparison without an account' },
  { name: 'easyshop.checkout.request', kind: 'Browser storage', use: 'Prevents a double order, until you close the tab' },
  { name: 'easyshop.theme', kind: 'Browser storage', use: 'Light or dark colours' },
];

const cell = 'border-t border-line px-4 py-3 align-top';

export default function PrivacyPage() {
  return (
    <div className="wrap max-w-4xl space-y-8">
      <Breadcrumbs items={[{ label: 'Privacy' }]} />
      <header className="space-y-3">
        <h1 className="text-3xl">Privacy</h1>
        <p className="text-muted">EasyShop is a demonstration shop. Orders are not shipped. Please use invented data only.</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl">Who is responsible</h2>
        <p className="text-muted">
          The person who runs this copy of EasyShop. No name or address is published here, because this is a demonstration. Anyone who opens the
          shop to real customers must add them, together with the legal basis for each use of data.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">What is stored</h2>
        <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Stored data">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead><tr><th className="px-4 py-3">Data</th><th className="px-4 py-3">Purpose</th><th className="px-4 py-3">How long</th></tr></thead>
            <tbody>{STORED.map((row) => <tr key={row.what}><td className={cell}>{row.what}</td><td className={cell}>{row.why}</td><td className={cell}>{row.time}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Cookies and browser storage</h2>
        <p className="text-muted">The shop uses only what it needs for functions that you ask for. There is no advertising, no analysis of your behaviour and no tracking, so there is no cookie banner.</p>
        <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Cookies and browser storage">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Kind</th><th className="px-4 py-3">Use</th></tr></thead>
            <tbody>{BROWSER.map((row) => <tr key={row.name}><td className={cell}>{row.name}</td><td className={cell}>{row.kind}</td><td className={cell}>{row.use}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Who else receives data</h2>
        <ul className="list-disc space-y-2 pl-5 text-muted">
          <li>Google Cloud, if this copy runs there: it hosts the shop, the database and the backups.</li>
          <li>Google, only if you choose to sign in with Google.</li>
          <li>PayPal, only if you choose to pay with PayPal. EasyShop never receives your card or bank details.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Your choices</h2>
        <p className="text-muted">
          Under <Link href="/profile/privacy" className="link">Your data</Link> you can download everything that is stored about you, and delete your
          account. You can change your name in your <Link href="/profile" className="link">profile</Link>. Removing an order from your list only hides
          it. Your personal details are removed from it after the time above, or when you delete your account.
        </p>
      </section>
    </div>
  );
}
