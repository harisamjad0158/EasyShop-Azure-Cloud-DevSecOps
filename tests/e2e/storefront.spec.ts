import AxeBuilder from '@axe-core/playwright';

import { card, expect, signUp, test } from './helpers';

const PAGES = ['/', '/shops', '/shops/gadgets', '/search?q=phone', '/offers', '/products/ID', '/cart', '/wishlist', '/compare', '/login', '/register', '/contact', '/privacy'];
const PRIVATE = ['/checkout', '/profile', '/profile/orders', '/profile/change-password', '/profile/privacy'];

for (const scheme of ['light', 'dark'] as const) {
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    test(`layout ${scheme} ${width}px`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await signUp(page);
      await page.goto('/shops/gadgets');
      const product = await card(page).getByRole('heading').getByRole('link').getAttribute('href');
      await card(page).getByTestId('add-to-cart').click();
      await expect(page.getByTestId('cart-line')).toHaveCount(1);
      for (const path of [...PAGES.filter((p) => !['/login', '/register'].includes(p)), ...PRIVATE]) {
        const url = path === '/products/ID' ? product! : path;
        await page.goto(url);
        await expect(page.locator('h1').first()).toBeVisible();
        const report = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          dark: document.documentElement.classList.contains('dark'),
          background: getComputedStyle(document.body).backgroundColor,
          h1: [...document.querySelectorAll('h1')].length,
          broken: [...document.images].filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src),
        }));
        expect(report, url).toEqual({ overflow: expect.any(Number), dark: scheme === 'dark', background: scheme === 'dark' ? 'rgb(17, 24, 39)' : 'rgb(255, 255, 255)', h1: 1, broken: [] });
        expect(report.overflow, `${url} scrolls sideways`).toBeLessThanOrEqual(0);
      }
    });
  }

  for (const path of [...PAGES, ...PRIVATE]) {
    test(`accessibility ${scheme} ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      if (PRIVATE.includes(path)) await signUp(page);
      await page.goto('/shops/gadgets');
      const product = await card(page).getByRole('heading').getByRole('link').getAttribute('href');
      if (path === '/checkout' || path === '/cart') {
        await card(page).getByTestId('add-to-cart').click();
        await expect(page.getByTestId('cart-line')).toHaveCount(1);
      }
      await page.goto(path === '/products/ID' ? product! : path);
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 140)).join(' | ')}`)).toEqual([]);
    });
  }
}

test('theme switch is kept after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('mega menu, hero slider and product rails', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('departments').click();
  await page.getByTestId('mega-menu').getByRole('link', { name: /^Furniture$/ }).hover();
  await page.getByTestId('mega-menu').getByRole('link', { name: /Beds/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Beds' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Next slide' }).click();
  await expect(page.getByTestId('hero').getByRole('link', { name: 'Shop furniture' })).toBeVisible();
});

test('mobile menu opens a department', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByTestId('open-menu').click();
  await page.getByTestId('mobile-menu').getByText('Books', { exact: true }).click();
  await page.getByTestId('mobile-menu').getByRole('link', { name: 'All Books' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Books' })).toBeVisible();
});

test('search suggestions, filters, sorting and pages', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Search products' }).fill('milk');
  await expect(page.getByTestId('suggestions').getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=milk/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('milk');

  await page.goto('/shops/grocery');
  await page.getByLabel('Sort by').selectOption({ label: 'Price: low to high' });
  await expect(page).toHaveURL(/sort=/);
  const prices = async () => (await page.getByTestId('product-grid').locator('p.text-lg > span').allInnerTexts()).map((text) => Number(text.replace(/[^\d.]/g, '')));
  await expect.poll(async () => { const list = await prices(); return list.every((value, i) => i === 0 || value >= list[i - 1]); }).toBe(true);
  await page.getByLabel('Lowest price').fill('5');
  await page.getByRole('button', { name: 'Apply price' }).click();
  await expect(page).toHaveURL(/min=5/);
  await expect.poll(async () => Math.min(...(await prices()))).toBeGreaterThanOrEqual(5);
  await page.goto('/shops/grocery');
  await page.getByRole('link', { name: 'Page 2' }).click();
  await expect(page.getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  await page.goto('/search?q=zzzzqqq');
  await expect(page.getByText('No products found')).toBeVisible();
});

test('picture zoom in, out and reset', async ({ page }) => {
  await page.goto('/shops/gadgets');
  await card(page).getByRole('heading').getByRole('link').click();
  await page.getByTestId('open-zoom').click();
  const level = page.getByTestId('zoom-level');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(level).toHaveText('150%');
  await page.getByRole('button', { name: 'Zoom out' }).click();
  await expect(level).toHaveText('100%');
  await page.getByTestId('zoom-stage').click();
  await expect(level).toHaveText('250%');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('compares products', async ({ page }) => {
  await page.goto('/shops/gadgets');
  for (const index of [0, 1]) {
    const item = page.getByTestId('product-card').nth(index);
    await item.hover();
    await item.getByRole('button', { name: /^Compare/ }).click();
  }
  await page.getByRole('link', { name: 'Compare 2' }).click();
  await expect(page.getByRole('region', { name: 'Product comparison' }).getByRole('columnheader')).toHaveCount(3);
});

test.describe('missing pages', () => {
  test.use({ allowed: ['404 ('] });
  test('answer 404', async ({ page }) => {
    for (const path of ['/nope', '/products/nope', '/shops/nope', '/shops/gadgets/nope']) {
      expect((await page.goto(path))?.status(), path).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
  });
});
