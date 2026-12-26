import { describe, expect, it } from 'vitest';

import { mockProviders } from '@/lib/mock';

const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;
const valid = {
  MOCK_PROVIDERS_ENABLED: 'true', APP_URL: 'http://127.0.0.1:3301',
  MOCK_PROVIDERS_PUBLIC_URL: 'http://127.0.0.1:3399', MOCK_PROVIDERS_INTERNAL_URL: 'http://mock:3399',
};

describe('mock providers', () => {
  it('are off unless switched on', () => {
    expect(mockProviders(env({}))).toBeNull();
    expect(mockProviders(env({ ...valid, MOCK_PROVIDERS_ENABLED: 'false' }))).toBeNull();
  });
  it('work on this computer only', () => {
    expect(mockProviders(env(valid))).toMatchObject({ public: 'http://127.0.0.1:3399' });
    expect(mockProviders(env({ ...valid, APP_URL: 'https://shop.example.com' }))).toBeNull();
    expect(mockProviders(env({ ...valid, MOCK_PROVIDERS_PUBLIC_URL: 'https://evil.example.com' }))).toBeNull();
  });
});
