import { randomBytes } from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { reconcile, verify, config } = vi.hoisted(() => ({ reconcile: vi.fn(), verify: vi.fn(), config: vi.fn() }));
vi.mock('@/lib/db', () => ({ default: vi.fn() }));
vi.mock('@/lib/payments/order-payments', () => ({ reconcilePayPalOrder: reconcile }));
vi.mock('@/lib/payments/paypal', () => ({ verifyWebhook: verify, getPayPalConfig: config }));

import { POST as webhook } from '@/app/api/payments/paypal/webhook/route';
import { GET as wishlist } from '@/app/api/wishlist/route';
import { POST as merge } from '@/app/api/cart/merge/route';
import { proxy } from '@/proxy';

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(`http://127.0.0.1:3300${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });
const event = { event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: { supplementary_data: { related_ids: { order_id: '5O190127TN364715T' } } } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'));
  vi.stubEnv('PAYPAL_WEBHOOK_ID', 'WH-1');
  vi.stubEnv('APP_URL', 'http://127.0.0.1:3300');
  config.mockReturnValue({ environment: 'sandbox' });
});

describe('PayPal webhook', () => {
  it('ignores a message whose signature PayPal does not confirm', async () => {
    verify.mockResolvedValue(false);
    const response = await webhook(post('/api/payments/paypal/webhook', event));
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(reconcile).not.toHaveBeenCalled();
  });
  it('checks the order with PayPal after a verified message', async () => {
    verify.mockResolvedValue(true);
    reconcile.mockResolvedValue('paid');
    const response = await webhook(post('/api/payments/paypal/webhook', event));
    expect(response.status).toBe(200);
    expect(reconcile).toHaveBeenCalledWith({ paypalOrderId: '5O190127TN364715T' });
  });
});

describe('Account data', () => {
  it('needs a session', async () => {
    expect((await wishlist(new NextRequest('http://127.0.0.1:3300/api/wishlist'))).status).toBe(401);
    expect((await merge(post('/api/cart/merge', { items: [] }))).status).toBe(401);
  });
});

describe('Cross-site requests', () => {
  it('are refused when they change something', async () => {
    const bad = await proxy(post('/api/orders', {}, { origin: 'https://evil.example.com' }));
    expect(bad?.status).toBe(403);
    const good = await proxy(post('/api/orders', {}, { origin: 'http://127.0.0.1:3300' }));
    expect(good?.status).not.toBe(403);
  });
});
