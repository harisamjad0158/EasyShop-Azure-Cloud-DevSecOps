import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isAuthenticated } from '@/lib/auth/utils';
import { safeRedirect } from '@/lib/auth/redirect';
import { contentSecurityPolicy } from '@/lib/security/csp';

/**
 * Browsers send Origin with every state-changing request. One from another
 * site is refused (in addition to the SameSite=Lax session cookie).
 */
function foreignOrigin(request: NextRequest): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return false;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const { host, origin: source } = new URL(origin);
    return host !== request.headers.get('host') &&
      (!process.env.APP_URL || source !== new URL(process.env.APP_URL).origin);
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith('/api/')) {
    return foreignOrigin(request)
      ? NextResponse.json({ error: 'Invalid request origin' }, { status: 403 })
      : NextResponse.next();
  }

  const matches = (route: string) =>
    pathname === route ||
    pathname.startsWith(`${route}/`);

  const protectedPage = [
    '/checkout',
    '/profile',
    '/admin',
  ].some(matches);

  const authPage =
    matches('/login') || matches('/register');

  const auth =
    protectedPage || authPage
      ? await isAuthenticated(request)
      : null;

  if (protectedPage && !auth) {
    const destination = new URL('/login', request.url);

    destination.searchParams.set(
      'redirect',
      pathname + request.nextUrl.search,
    );

    return NextResponse.redirect(destination);
  }

  if (authPage && auth) {
    return NextResponse.redirect(
      new URL(
        safeRedirect(
          request.nextUrl.searchParams.get('redirect'),
        ),
        request.url,
      ),
    );
  }

  if (matches('/admin') && auth?.role !== 'admin') {
    return NextResponse.redirect(
      new URL('/', request.url),
    );
  }

  const headers = new Headers(request.headers);

  headers.delete('x-user-id');
  headers.delete('x-user-role');

  // Next.js puts the nonce of this policy on its own scripts.
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentSecurityPolicy(nonce);

  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);

  const response = NextResponse.next({
    request: { headers },
  });

  response.headers.set('Content-Security-Policy', policy);

  return response;
}

export const config = {
  matcher: [
    // Every page; not the API, build assets or files such as images.
    '/((?!api/|_next/|.*\\.[a-z0-9]+$).*)',
    '/api/:path*',
  ],
};
