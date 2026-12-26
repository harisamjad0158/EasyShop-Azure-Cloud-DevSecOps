/**
 * Isolated stand-in for Google and PayPal, for local tests only.
 *
 * It is ignored unless it is switched on explicitly AND the app itself is
 * served from this machine, so a deployed site can never use it by accident.
 */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

export type MockProviders = {
  /** Address the server uses (container network). */
  internal: string;
  /** Address the browser uses. */
  public: string;
};

export function mockProviders(env: NodeJS.ProcessEnv = process.env): MockProviders | null {
  if (env.MOCK_PROVIDERS_ENABLED !== 'true') return null;
  try {
    const app = new URL(env.APP_URL ?? '');
    const internal = new URL(env.MOCK_PROVIDERS_INTERNAL_URL ?? '');
    const external = new URL(env.MOCK_PROVIDERS_PUBLIC_URL ?? '');
    if (!LOOPBACK.has(app.hostname) || !LOOPBACK.has(external.hostname)) return null;
    return { internal: internal.origin, public: external.origin };
  } catch {
    return null;
  }
}
