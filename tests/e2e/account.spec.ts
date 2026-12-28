import { call, card, expect, newEmail, PASSWORD, signUp, test } from './helpers';

test.use({ allowed: ['400 (', '401 (', '403 (', '409 ('] });

test('sign up, sign out, sign in, wrong password, password change', async ({ page }) => {
  const email = newEmail();
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Test Customer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Repeat password').fill('different-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'different' })).toBeVisible();
  await page.getByLabel('Repeat password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Account of Test Customer');
  await page.reload();
  await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Account of Test Customer');
  expect((await call(page, '/api/auth/me')).data.user?.role ?? 'user').toBe('user');

  await page.goto('/profile/change-password');
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill('Another-Pass-2');
  await page.getByLabel('Repeat new password').fill('Another-Pass-2');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your password was changed')).toBeVisible();
  await page.getByTestId('logout').click();
  await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Sign in');

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('Another-Pass-2');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Account of Test Customer');
});

test('private pages need a session and never redirect to another site', async ({ page }) => {
  for (const path of ['/profile', '/profile/orders', '/checkout', '/admin']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?redirect=/);
  }
  await signUp(page);
  await page.goto('/login?redirect=https://evil.example.com');
  expect(new URL(page.url()).host).toBe('127.0.0.1:3301');
});

test.describe('Google (local mock)', () => {
  const start = async (page: import('@playwright/test').Page, email: string, button = 'Continue') => {
    await page.goto('/login');
    await page.getByTestId('google').click();
    expect(new URL(page.url()).searchParams.get('scope')).toBe('openid email profile');
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: button, exact: true }).click();
  };

  test('creates a normal account and signs in to it again', async ({ page }) => {
    const email = newEmail();
    await start(page, email);
    await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Account of Google Tester');
    const first = (await call(page, '/api/auth/me')).data;
    expect(JSON.stringify(first)).not.toContain('admin');
    await call(page, '/api/auth/logout', 'POST');
    await start(page, email);
    await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Account of Google Tester');
    expect((await call(page, '/api/auth/me')).data).toEqual(first);
  });

  for (const button of ['Continue with an unverified email', 'Continue with a forged token', 'Cancel']) {
    test(`refuses: ${button}`, async ({ page }) => {
      await start(page, newEmail(), button);
      await expect(page).toHaveURL(/\/login\?.*error=/);
      await expect(page.getByRole('alert').first()).toBeVisible();
      await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Sign in');
    });
  }

  test('does not take over a password account, but links after sign-in', async ({ page }) => {
    const email = await signUp(page);
    await call(page, '/api/auth/logout', 'POST');
    await start(page, email);
    await expect(page).toHaveURL(/\/login\?.*error=/);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByTestId('account')).toHaveAttribute('aria-label', /Account of/);
    await page.goto('/profile');
    await page.getByTestId('link-google').click();
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByText('Your Google account is linked')).toBeVisible();
  });

  test('a changed state is refused', async ({ page }) => {
    await page.goto('/login');
    await page.goto('/api/auth/google/callback?code=x&state=forged');
    await expect(page).toHaveURL(/error=/);
  });
});

test('download the data, then delete the account', async ({ page, context }) => {
  const email = await signUp(page);
  await page.goto('/shops/gadgets');
  await card(page).getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  const old = (await context.cookies()).filter((cookie) => cookie.name === 'token');

  await page.goto('/profile/privacy');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-data').click()]);
  expect(download.suggestedFilename()).toBe('easyshop-my-data.json');
  const { data } = await call(page, '/api/auth/me/export');
  expect(data.account.email).toBe(email);
  expect(data.cart.items).toHaveLength(1);
  expect(JSON.stringify(data)).not.toMatch(/\$2[aby]\$/);

  await page.getByLabel('Your email address, to confirm').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByTestId('delete-account').click();
  await expect(page.getByRole('alert').filter({ hasText: 'not correct' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByTestId('delete-account').click();
  await expect(page.getByTestId('account')).toHaveAttribute('aria-label', 'Sign in');

  expect((await call(page, '/api/auth/login', 'POST', { email, password: PASSWORD })).status).toBe(401);
  // A session that was copied before the deletion can store nothing.
  await context.addCookies(old);
  expect((await call(page, '/api/cart', 'POST', { productId: '05', quantity: 1 })).status).toBe(401);
});
