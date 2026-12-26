import { describe, expect, it } from 'vitest';

import User from '@/lib/models/user';
import Product from '@/lib/models/product';

describe('User model with Google accounts', () => {
  it('still requires a password for email accounts', async () => {
    const user = new User({ name: 'A', email: 'a@example.com' });
    await expect(user.validate()).rejects.toMatchObject({ errors: { password: expect.anything() } });
  });

  it('allows Google-only accounts without a password', async () => {
    const user = new User({ name: 'A', email: 'a@example.com', googleSub: 'g-1' });
    await expect(user.validate()).resolves.toBeUndefined();
  });

  it('never matches a password for an account without one', async () => {
    const user = new User({ name: 'A', email: 'a@example.com', googleSub: 'g-1' });
    await expect(user.matchPassword('anything-at-all')).resolves.toBe(false);
  });

  it('defaults to the user role and keeps googleSub out of default queries', () => {
    const user = new User({ name: 'A', email: 'a@example.com', googleSub: 'g-1' });
    expect(user.role).toBe('user');
    expect(User.schema.path('googleSub').options.select).toBe(false);
    expect(User.schema.path('password').options.select).toBe(false);
  });

  it('keeps the minimum password length for email accounts', async () => {
    const user = new User({ name: 'A', email: 'a@example.com', password: 'short' });
    await expect(user.validate()).rejects.toMatchObject({ errors: { password: expect.anything() } });
  });
});

describe('Product model', () => {
  const base = { originalId: 'x', title: 'Phone', description: 'd', price: 1, amount: 1, shop_category: 'gadgets' };

  it('accepts a product with only the original required fields', async () => {
    await expect(new Product(base).validate()).resolves.toBeUndefined();
  });

  it('rejects negative prices and stock', async () => {
    await expect(new Product({ ...base, price: -1 }).validate()).rejects.toMatchObject({ errors: { price: expect.anything() } });
    await expect(new Product({ ...base, amount: -1 }).validate()).rejects.toMatchObject({ errors: { amount: expect.anything() } });
  });
});
