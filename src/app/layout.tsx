import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';

import '@fontsource-variable/outfit';
import './globals.css';

import Footer from '@/components/layout/Footer';
import Header, { BottomBar } from '@/components/layout/Header';
import Overlays from '@/components/layout/Overlays';
import Providers from '@/components/layout/Providers';
import { currentUser } from '@/lib/auth/current-user';
import { getMenu } from '@/lib/catalog';

export const metadata: Metadata = {
  title: { default: 'EasyShop: electronics, fashion, groceries and more', template: '%s | EasyShop' },
  description: 'Shop electronics, clothing, groceries, furniture, books and more. Pay in cash on delivery.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#111827' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, menu, head] = await Promise.all([currentUser(), getMenu().catch(() => []), headers()]);
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers user={user} nonce={head.get('x-nonce') ?? undefined}>
          <a href="#main" className="sr-only z-50 rounded bg-accent px-4 py-2 font-semibold text-[#1F2937] focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
          <Header menu={menu} />
          <main id="main" className="min-h-[60vh]">{children}</main>
          <Footer />
          <BottomBar />
          <Overlays />
        </Providers>
      </body>
    </html>
  );
}
