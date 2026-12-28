import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  findById: vi.fn(), userExists: vi.fn(), deleteUser: vi.fn(),
  cartFind: vi.fn(), deleteCart: vi.fn(),
  orderFind: vi.fn(), orderExists: vi.fn(), updateOrders: vi.fn(),
  cancel: vi.fn(), paypal: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ default: vi.fn() }));
vi.mock('@/lib/models/user', () => ({ default: { findById: m.findById, exists: m.userExists, deleteOne: m.deleteUser } }));
vi.mock('@/lib/models/cart', () => ({ default: { findOne: m.cartFind, deleteOne: m.deleteCart } }));
vi.mock('@/lib/models/order', () => ({ default: { find: m.orderFind, exists: m.orderExists, updateMany: m.updateOrders } }));
vi.mock('@/lib/commerce/order-service', () => ({ changeOrderStatus: m.cancel }));
vi.mock('@/lib/payments/order-payments', () => ({ assertNotPaidAtPayPal: m.paypal, PaymentError: class extends Error { status = 409; } }));

import { DELETE } from '@/app/api/auth/me/route';
import { GET as download } from '@/app/api/auth/me/export/route';
import { anonymousOrder } from '@/lib/account/personal-data';
import { requireAccount } from '@/lib/auth/account';
import { generateToken } from '@/lib/auth/utils';

const ID = '507f1f77bcf86cd799439011';
const EMAIL = 'customer@example.com';
const SESSION = { id: 'session' };
let token: string;
let address = 0;

const request = (method = 'GET', body?: unknown, signedIn = true) =>
  new NextRequest('http://127.0.0.1:3300/api/auth/me', {
    method,
    headers: { 'x-forwarded-for': `10.0.0.${address}`, ...(signedIn ? { cookie: `token=${token}` } : {}) },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
/** A query that can be refined in any way and then answers. */
const query = (value: unknown) => {
  const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(value).then(ok) };
  for (const name of ['select', 'sort', 'lean', 'session']) q[name] = vi.fn(() => q);
  return q;
};
const account = (extra: object = {}) => ({
  _id: { toString: () => ID }, name: 'Customer', email: EMAIL, role: 'user', password: 'hash',
  matchPassword: vi.fn(async (entered: string) => entered === 'right'), ...extra,
});
const open = (status: string, paymentStatus = 'pending') => ({ _id: { toString: () => `order-${status}` }, status, paymentStatus });
const confirm = { email: EMAIL, password: 'right' };

beforeEach(async () => {
  vi.resetAllMocks();
  address += 1;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'));
  token = await generateToken({ userId: ID, role: 'user' });
  m.findById.mockReturnValue(query(account()));
  m.orderFind.mockReturnValue(query([]));
  m.orderExists.mockReturnValue(query(null));
  m.cartFind.mockReturnValue(query(null));
  vi.spyOn(mongoose.connection, 'transaction').mockImplementation((async (work: (s: unknown) => unknown) => work(SESSION)) as never);
});

const nothingDeleted = () => {
  expect(m.deleteUser).not.toHaveBeenCalled();
  expect(m.updateOrders).not.toHaveBeenCalled();
  expect(m.deleteCart).not.toHaveBeenCalled();
};

describe('Account deletion', () => {
  it('deletes the account and cart, and removes the customer from the orders, in one transaction', async () => {
    const response = await DELETE(request('DELETE', confirm));
    expect(response.status).toBe(200);
    expect(m.deleteUser).toHaveBeenCalledWith({ _id: ID }, { session: SESSION });
    expect(m.deleteCart).toHaveBeenCalledWith({ user: ID }, { session: SESSION });
    const [filter, update, options] = m.updateOrders.mock.calls[0];
    expect(filter).toEqual({ user: ID });
    expect(options).toEqual({ session: SESSION });
    expect(update.$set.user).toMatch(/^deleted-/);
    expect(response.headers.get('set-cookie')).toMatch(/token=;.*(Max-Age=0|Expires=Thu, 01 Jan 1970)/i);
  });
  it('cancels unpaid open orders first, after asking PayPal', async () => {
    m.orderFind.mockReturnValue(query([open('pending')]));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(200);
    expect(m.paypal).toHaveBeenCalledWith(ID, 'order-pending');
    expect(m.cancel).toHaveBeenCalledWith('order-pending', ID, 'user', 'cancelled');
  });
  it.each([open('processing'), open('shipped', 'paid'), open('pending', 'paid')])('waits for an order in progress: $status, $paymentStatus', async (order) => {
    m.orderFind.mockReturnValue(query([open('pending'), order]));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(409);
    expect(m.cancel).not.toHaveBeenCalled();
    nothingDeleted();
  });
  it('waits for a payment under review', async () => {
    m.orderExists.mockReturnValue(query({ _id: ID }));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(409);
    nothingDeleted();
  });
  it('stops when an order arrives during the deletion', async () => {
    m.orderExists.mockReturnValueOnce(query(null)).mockReturnValueOnce(query({ _id: ID }));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(409);
    nothingDeleted();
  });
  it('needs a session', async () => {
    expect((await DELETE(request('DELETE', confirm, false))).status).toBe(401);
    nothingDeleted();
  });
  it.each([
    [{ ...confirm, email: 'other@example.com' }, 400],
    [{ ...confirm, password: 'wrong' }, 403],
    [{ email: EMAIL }, 403],
    [{ ...confirm, role: 'admin' }, 400],
    [{ email: { $ne: null }, password: 'right' }, 400],
    ['{', 400],
  ])('refuses %j', async (body, status) => {
    expect((await DELETE(request('DELETE', body))).status).toBe(status);
    nothingDeleted();
  });
  it('slows down password guessing', async () => {
    for (let i = 0; i < 10; i += 1) await DELETE(request('DELETE', { ...confirm, password: 'wrong' }));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(429);
    nothingDeleted();
  });
  it('needs no password when the account only uses Google', async () => {
    m.findById.mockReturnValue(query(account({ password: undefined, googleSub: 'g-1' })));
    expect((await DELETE(request('DELETE', { email: EMAIL }))).status).toBe(200);
  });
  it('never deletes an administrator', async () => {
    m.findById.mockReturnValue(query(account({ role: 'admin' })));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(403);
    nothingDeleted();
  });
  it('answers 401 when the account is already gone, and 500 on a database error', async () => {
    m.findById.mockReturnValueOnce(query(null));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(401);
    m.deleteUser.mockRejectedValue(new Error('down'));
    expect((await DELETE(request('DELETE', confirm))).status).toBe(500);
  });
});

describe('Data download', () => {
  it('contains the account, cart and orders, but no password hash', async () => {
    m.findById.mockReturnValue(query(account({ googleSub: 'g-1', wishlist: ['05'] })));
    m.cartFind.mockReturnValue(query({ items: [{ product: '05' }] }));
    m.orderFind.mockReturnValue(query([{ total: 12, shippingAddress: { fullName: 'Customer' } }]));
    const response = await download(request());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toContain('attachment');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const text = await response.text();
    expect(text).not.toContain('hash');
    expect(JSON.parse(text)).toMatchObject({ account: { email: EMAIL, googleAccountId: 'g-1', hasPassword: true }, wishlist: ['05'], orders: [{ total: 12 }] });
    expect(m.orderFind).toHaveBeenCalledWith({ user: ID });
  });
  it('needs a session and an existing account', async () => {
    expect((await download(request('GET', undefined, false))).status).toBe(401);
    m.findById.mockReturnValue(query(null));
    expect((await download(request())).status).toBe(401);
  });
  it('answers 500 on a database error', async () => {
    m.findById.mockImplementation(() => { throw new Error('down'); });
    expect((await download(request())).status).toBe(500);
  });
});

describe('Sessions of deleted accounts', () => {
  it('cannot store new data', async () => {
    m.userExists.mockResolvedValue(null);
    await expect(requireAccount(ID)).rejects.toThrow('Authentication required');
    m.userExists.mockResolvedValue({ _id: ID });
    await expect(requireAccount(ID)).resolves.toBeUndefined();
  });
});

it('keeps no personal field in an anonymous order', () => {
  const update = anonymousOrder('deleted-1');
  expect(new Set(Object.values(update.$set.shippingAddress))).toEqual(new Set(['removed']));
  expect(Object.keys(update.$unset).sort()).toEqual(['billingAddress', 'contact', 'idempotencyKey', 'requestFingerprint']);
});
