import { test } from '@playwright/test';
import { add, build, ROOFTOP, saveKey, slice, spot, wheel } from './helpers';

// Screens for comparing by eye with the design's screenshots. Run with SHOTS=<folder>.
const dir = process.env.SHOTS;
test.skip(!dir, 'only when SHOTS is set');

test('landing', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(4500);
  await page.screenshot({ path: dir + '/01.png' });
  for (const t of ['Sprint', 'Idea', 'Burst']) { await page.getByRole('button', { name: t }).click(); await page.waitForTimeout(2500); await page.screenshot({ path: `${dir}/01-${t}.png` }); }
});
test('app', async ({ page }) => {
  await saveKey(page);
  await build(page, 'The empty rooftop', ROOFTOP);
  await page.screenshot({ path: dir + '/03.png' });
  const o = await spot(page, 'Open-air cinema');
  await page.mouse.click(o.x, o.y, { button: 'right' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: dir + '/04.png' });
  await wheel(page, 'Color').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: dir + '/05.png' });
  await slice(page, 'More colours and hex code').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: dir + '/05b.png' });
  await page.keyboard.press('Escape');
  await page.mouse.click(430, 700, { button: 'right' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: dir + '/06.png' });
  await page.keyboard.press('Escape');
  await page.getByLabel('Speak your thoughts').click();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: dir + '/07.png' });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: dir + '/10.png' });
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await add(page, 'Sunrise yoga', 'Swap market', 'Stargazing', 'Beehives', 'Long-table dinners', 'Kite workshop');
  await page.screenshot({ path: dir + '/09.png' });
  await page.getByRole('button', { name: 'Your files' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: dir + '/02.png' });
  await page.getByLabel('Settings').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: dir + '/02c.png' });
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: dir + '/02d.png' });
});
