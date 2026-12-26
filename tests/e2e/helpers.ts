import { randomUUID } from 'node:crypto';
import { expect, test as base, type Page } from '@playwright/test';

/** Every test fails when the page logs an error, unless it expects that status code. */
export const test = base.extend<{ allowed: string[]; watch: void }>({
  allowed: [[], { option: true }],
  watch: [async ({ page, allowed }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    // Like a person, do not click before the page has started.
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      if (new URL(page.url()).port !== '3399') await page.locator('html[data-ready]').waitFor({ state: 'attached' });
      return response;
    };
    await use();
    expect(errors.filter((text) => !allowed.some((part) => text.includes(part)))).toEqual([]);
  }, { auto: true }],
});
export { expect };

/** Fresh for every test worker; only ever used against the isolated test copy. */
export const PASSWORD = `Test-${randomUUID()}-A1!`;
export const newEmail = () => `e2e-${randomUUID().slice(0, 12)}@example.com`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers differ per route
type Reply = { status: number; data: any };
/** Calls the API from inside the page, with the browser's own cookies. */
export const call = (page: Page, path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}): Promise<Reply> =>
  page.evaluate(async ([p, m, b, h]) => {
    const response = await fetch(p as string, { method: m as string, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...(h as object) }, body: b ? JSON.stringify(b) : undefined });
    return { status: response.status, data: await response.json().catch(() => null) };
  }, [path, method, body, headers] as const);

export async function signUp(page: Page, email = newEmail()) {
  await page.goto('/contact');
  const { status } = await call(page, '/api/auth/register', 'POST', { name: 'Test Customer', email, password: PASSWORD });
  expect(status).toBe(201);
  return email;
}

export const card = (page: Page) => page.getByTestId('product-card').filter({ has: page.getByTestId('add-to-cart') }).first();
export const count = (page: Page) => page.getByTestId('cart-count');
export const closeDialog = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

export async function fillCheckout(page: Page) {
  await page.getByLabel('Phone').fill('+49 421 000000');
  await page.getByLabel('Street and house number').fill('Teststrasse 1');
  await page.getByLabel('Postcode').fill('28195');
  await page.getByLabel('City').fill('Bremen');
  await page.getByLabel('Country').fill('Germany');
}

export const stockOf = async (page: Page, id: string) =>
  (await call(page, '/api/cart/quote', 'POST', { items: [{ productId: id, quantity: 1 }] })).data.items[0].stock as number;
