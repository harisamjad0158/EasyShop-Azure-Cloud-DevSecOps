import { call, card, closeDialog, count, expect, newEmail, PASSWORD, signUp, test } from './helpers';

for (const [name, path] of [['home', '/'], ['department', '/shops/gadgets'], ['category', '/shops/gadgets/laptops'], ['search', '/search?q=milk'], ['offers', '/offers']] as const) {
  test(`adds to the cart from ${name}`, async ({ page }) => {
    await page.goto(path);
    await card(page).getByTestId('add-to-cart').click();
    await expect(page.getByTestId('cart-drawer').getByTestId('cart-line')).toHaveCount(1);
    await expect(count(page)).toHaveText('1');
  });
}

test('adds from detail page, related products, quick view and wishlist', async ({ page }) => {
  await page.goto('/shops/gadgets');
  await card(page).getByRole('heading').getByRole('link').click();
  await page.getByTestId('buybox-add').click();
  await closeDialog(page);
  await page.getByRole('region', { name: 'Related products' }).getByTestId('add-to-cart').first().click();
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await closeDialog(page);

  await page.goto('/shops/furniture');
  await card(page).hover();
  await card(page).getByTestId('quick-view').click();
  await page.getByTestId('quick-view-dialog').getByTestId('buybox-add').click();
  await expect(page.getByTestId('cart-line')).toHaveCount(3);
  await closeDialog(page);

  await page.goto('/shops/bags');
  await card(page).getByTestId('wish').click();
  await page.goto('/wishlist');
  await card(page).getByTestId('add-to-cart').click();
  await expect(page.getByTestId('cart-line')).toHaveCount(4);
  await expect(count(page)).toHaveText('4');
});

test('changes quantity, removes, empties and survives a reload', async ({ page }) => {
  await page.goto('/shops/gadgets/laptops');
  await card(page).getByTestId('add-to-cart').click();
  const line = page.getByTestId('cart-line');
  await line.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(line.getByTestId('quantity')).toHaveText('2');
  await line.getByRole('button', { name: 'Decrease quantity' }).click();
  await expect(line.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
  await line.getByRole('button', { name: 'Increase quantity' }).click();
  await page.goto('/cart');
  await expect(line.getByTestId('quantity')).toHaveText('2');
  await expect(count(page)).toHaveText('2');
  const price = Number((await line.getByText('each').innerText()).replace(/[^\d.]/g, ''));
  await expect(page.getByTestId('total')).toHaveText(`$${(price * 2 + 20).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
  await page.getByTestId('remove-line').click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  await expect(count(page)).toHaveCount(0);

  await page.goto('/shops/gadgets/laptops');
  await card(page).getByTestId('add-to-cart').click();
  await page.goto('/cart');
  await page.getByTestId('clear-cart').click();
  await page.reload();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('needs a size, keeps the choice and stops at the stock', async ({ page }) => {
  await page.goto('/shops/clothing');
  await page.getByTestId('choose-options').first().click();
  const box = page.getByTestId('quick-view-dialog');
  await box.getByTestId('buybox-add').click();
  await expect(box.getByRole('alert')).toContainText('size');
  if (await box.getByTestId('color').count()) await box.getByTestId('color').first().click();
  await box.getByTestId('size').first().click();
  await box.getByTestId('buybox-add').click();
  await expect(page.getByTestId('cart-line')).toContainText('Size');

  await page.goto('/shops/gadgets/cameras');
  const low = page.getByTestId('product-card').filter({ hasText: 'Only 2 left' }).first();
  await low.getByTestId('add-to-cart').click();
  const line = page.getByTestId('cart-line').filter({ hasNotText: 'Size' });
  await line.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(line.getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
});

test('guest cart and wishlist move into the account once, without duplicates', async ({ page }) => {
  const email = await signUp(page);
  await page.reload();
  await page.goto('/shops/gadgets/laptops');
  const id = (await card(page).getAttribute('data-id'))!;
  await card(page).getByTestId('add-to-cart').click();
  await expect(count(page)).toHaveText('1');
  await expect.poll(async () => (await call(page, '/api/cart')).data.items?.length ?? (await call(page, '/api/cart')).data.cart?.items.length).toBe(1);
  await call(page, '/api/auth/logout', 'POST');

  await page.goto('/shops/gadgets/laptops');
  await expect(count(page)).toHaveCount(0);
  await card(page).getByTestId('add-to-cart').click();
  await page.getByTestId('cart-line').getByRole('button', { name: 'Increase quantity' }).click();
  await closeDialog(page);
  await card(page).getByTestId('wish').click();

  await page.goto('/login?redirect=/cart');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/cart');
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await expect(page.getByTestId('cart-line')).toHaveAttribute('data-id', id);
  await expect(page.getByTestId('quantity')).toHaveText('2');
  await page.reload();
  await expect(page.getByTestId('quantity')).toHaveText('2');
  await page.goto('/profile/wishlists');
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByTestId('wish').click();
  await expect(page.getByText('Your wishlist is empty')).toBeVisible();
});

test.describe('server', () => {
  test.use({ allowed: ['400 (', '401 (', '403 ('] });
  test('ignores prices from the browser and other customers stay out', async ({ page }) => {
    await page.goto('/contact');
    const quote = await call(page, '/api/cart/quote', 'POST', { items: [{ productId: '1', quantity: 1, price: 0.01 }] });
    expect(quote.status === 400 || quote.data.items.every((item: { price: number }) => item.price !== 0.01)).toBe(true);
    expect((await call(page, '/api/orders')).status).toBe(401);
    await signUp(page, newEmail());
    expect((await call(page, '/api/products', 'POST', { title: 'x' })).status).toBe(403);
  });
});
