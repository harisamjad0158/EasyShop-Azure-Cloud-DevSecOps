// Takes the README pictures from the test copy (http://127.0.0.1:3301) with invented data.
import { randomUUID } from 'node:crypto';
import { chromium } from '@playwright/test';

const BASE = 'http://127.0.0.1:3301';
const browser = await chromium.launch({ channel: 'chrome' });
const DESKTOP = { width: 1440, height: 900 };
const open = async (colorScheme = 'light', viewport = DESKTOP) => {
  const page = await browser.newPage({ colorScheme, viewport, reducedMotion: 'reduce', deviceScaleFactor: viewport.width < 500 ? 2 : 1 });
  const goto = async (path) => { await page.goto(BASE + path); await page.locator('html[data-ready]').waitFor({ state: 'attached' }); };
  const shot = async (name) => {
    await page.waitForLoadState('networkidle');
    await page.getByTestId('toast').locator('p').waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
    await page.screenshot({ path: `docs/images/${name}.png` });
  };
  const add = async (path) => {
    await goto(path);
    await page.getByTestId('add-to-cart').first().click();
    await page.getByTestId('cart-line').first().waitFor();
  };
  return { page, goto, shot, add };
};
const plain = async () => {
  const { goto, shot, page } = await open();
  await goto('/'); await shot('home-light');
  await page.getByTestId('departments').click(); await shot('mega-menu');
  await goto('/shops/gadgets'); await shot('product-listing');
  await page.getByRole('link', { name: 'Macbook Pro M1' }).first().click(); await page.getByTestId('buy-box').waitFor(); await shot('product-detail');
  await goto('/login'); await shot('sign-in');
  await goto('/register'); await shot('sign-up');
};
const dark = async () => {
  const { goto, shot } = await open('dark');
  await goto('/'); await shot('home-dark');
  await goto('/shops/furniture'); await shot('product-listing-dark');
};
const mobile = async () => {
  const { goto, shot, add } = await open('light', { width: 390, height: 844 });
  await goto('/'); await shot('mobile-home');
  await goto('/shops/grocery'); await shot('mobile-listing');
  await add('/shops/gadgets/laptops'); await shot('mobile-cart');
};
const buying = async () => {
  const { page, goto, shot, add } = await open();
  await goto('/contact');
  await page.evaluate(([email, password]) => fetch('/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Alex Example', email, password }) }), [`alex-${randomUUID().slice(0, 4)}@example.com`, `Test-${randomUUID()}-A1!`]);
  const fill = async () => {
    for (const [label, value] of [['Phone', '+49 421 000000'], ['Street and house number', 'Example Street 1'], ['Postcode', '28195'], ['City', 'Bremen'], ['Country', 'Germany']]) await page.getByLabel(label).fill(value);
  };
  await add('/shops/gadgets/laptops'); await add('/shops/furniture'); await add('/shops/books');
  await goto('/cart'); await page.getByText('…').first().waitFor({ state: 'detached' }).catch(() => {}); await shot('cart');
  await goto('/checkout'); await fill(); await shot('checkout');
  await page.getByTestId('place-order').click(); await page.getByTestId('confirmation').waitFor(); await shot('cod-confirmation');
  await add('/shops/bakery'); await goto('/checkout'); await fill();
  await page.getByTestId('pay-paypal').check(); await page.getByTestId('pay-paypal').scrollIntoViewIfNeeded(); await shot('paypal-mock-checkout');
  await page.getByTestId('place-order').click(); await page.getByRole('heading', { name: 'Mock PayPal' }).waitFor(); await shot('paypal-mock-approval');
  await page.getByRole('button', { name: 'Pay now' }).click(); await page.getByTestId('confirmation').waitFor();
  await goto('/profile/orders'); await shot('order-history');
};
await Promise.all([plain(), dark(), mobile(), buying()]);
await browser.close();
