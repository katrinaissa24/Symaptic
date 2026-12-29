import { expect, test } from '@playwright/test';
import { add, bar, newMap, thought } from './helpers';

test('a reload keeps the map, the view, half-typed words and the sprint', async ({ page }) => {
  page.on('dialog', () => { throw new Error('nothing is lost, so nothing should ask'); });
  await newMap(page, 'Party');
  await add(page, 'Food', 'Music');
  await thought(page, 'Food').dblclick();
  await page.getByLabel('Edit this thought').fill('Food and drinks');
  await page.reload();
  await expect(thought(page, 'Food and drinks')).toBeVisible();
  await expect(page.locator('[data-thought]')).toHaveCount(3);

  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await add(page, 'Balloons');
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole('listitem')).toHaveText(['Balloons']);
  await expect(page.getByRole('timer')).toHaveText(/2:5\d/);

  await page.goto('/files');
  await page.getByRole('button', { name: /Party/ }).click();
  await expect(thought(page, 'Music')).toBeVisible();
});

test('two tabs on one map do not overwrite each other', async ({ page, context }) => {
  await newMap(page, 'Party');
  const other = await context.newPage();
  await other.goto(page.url());
  await add(other, 'From the second tab');
  await expect(thought(page, 'From the second tab')).toBeVisible();
  await add(page, 'From the first tab');
  await expect(thought(other, 'From the first tab')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-thought]')).toHaveCount(3);
});

test('Ctrl Z undoes and Ctrl Y redoes', async ({ page }) => {
  await newMap(page, 'Party');
  await add(page, 'Food');
  await thought(page, 'Party').click();
  await page.keyboard.press('Control+z');
  await expect(thought(page, 'Food')).toHaveCount(0);
  await page.keyboard.press('Control+y');
  await expect(thought(page, 'Food')).toBeVisible();
  await page.keyboard.press('Meta+z');
  await expect(thought(page, 'Food')).toHaveCount(0);
  await page.keyboard.press('Meta+Shift+z');
  await expect(thought(page, 'Food')).toBeVisible();
  // While typing, the keys belong to the text field.
  await bar(page).fill('abc');
  await bar(page).press('Control+y');
  await expect(page.locator('[data-thought]')).toHaveCount(2);
});
