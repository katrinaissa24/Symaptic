import { expect, test } from '@playwright/test';
import { add, build, drag, settle, slice, spot, thought, wheel } from './helpers';

test('works in this browser, with no errors and a strict security policy', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const home = await page.goto('/');
  await expect(page.getByRole('link', { name: 'Contribute to the repository.' })).toHaveAttribute('href', 'https://github.com/katrinaissa24/Symaptic');
  const policy = home!.headers()['content-security-policy'];
  expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  await page.waitForTimeout(300);
  await build(page, 'سهرة الصيف', { 'Food أكل': ['Pain au chocolat', 'منقوشة زعتر مع خضرا'], Music: ['Band'] });
  await expect(thought(page, 'Food أكل')).toHaveAttribute('dir', 'auto');
  // Arabic uses its own font, and every box is big enough for its words
  const bad = await page.locator('[data-thought]').evaluateAll((all) => all.filter((b) => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
  expect(bad).toEqual([]);
  expect(await page.evaluate(() => [...document.fonts].some((f) => /Arabic/i.test(f.family) && f.status === 'loaded'))).toBe(true);
  const p = await spot(page, 'Music');
  await drag(page, p, { x: p.x, y: p.y + 100 });
  expect(Math.abs((await spot(page, 'Music')).y - p.y - 100)).toBeLessThan(2);
  const m = await spot(page, 'Music');
  await page.mouse.click(m.x, m.y, { button: 'right' });
  await expect(slice(page, 'Add')).toBeVisible();
  await wheel(page, 'Add').click();
  await page.keyboard.type('DJ');
  await page.keyboard.press('Enter');
  await settle(page);
  await expect(thought(page, 'DJ')).toBeVisible();
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await add(page, 'Un, deux');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(thought(page, 'DJ')).toBeVisible();
  expect(errors).toEqual([]);
});

test('small screens do not break', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/files']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await page.getByRole('button', { name: 'Start a new map' }).click();
  await page.keyboard.press('Escape');
  for (const v of ['Sprint', 'List', 'Map']) {
    await page.getByRole('button', { name: v, exact: true }).click();
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeInViewport({ ratio: 1 });
  }
});
