import { expect, test, type Page } from '@playwright/test';
import { add, bar, board, build, drag, newMap, ROOFTOP, settle, slice, spot, thought, wheel } from './helpers';

const SMALL = { Food: ['Bread', 'Cheese'], Music: ['Band'] };
const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');
const near = (a: { x: number; y: number }, b: { x: number; y: number }, gap = 2) => Math.abs(a.x - b.x) < gap && Math.abs(a.y - b.y) < gap;
const open = async (page: Page, name: string) => { const p = await spot(page, name); await page.mouse.click(p.x, p.y, { button: 'right' }); await expect(slice(page, 'Add')).toBeFocused(); };
const dots = (page: Page, name: string) => page.locator('[data-board] div', { has: thought(page, name) }).last();

test('a new map, named, with three thoughts, then a correct card', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Start brainstorming' }).click();
  await page.getByRole('button', { name: 'Start a new map' }).click();
  const field = page.getByLabel('Edit this thought');
  await expect(field).toHaveValue('Untitled');
  await page.keyboard.type('Holiday'); // the old name is selected, so typing replaces it
  await page.keyboard.press('Enter');
  await add(page, 'Beach', 'Train', 'Museum');
  for (const t of ['Beach', 'Train', 'Museum']) await expect(thought(page, t)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: /Holiday.*Just now/ })).toBeVisible();
  await page.getByRole('button', { name: /Holiday/ }).click();
  await expect(thought(page, 'Museum')).toBeVisible();
});

test('an untouched map disappears, and an unknown address goes to Your files', async ({ page }) => {
  await page.goto('/files');
  await page.getByRole('button', { name: 'Start a new map' }).click();
  await expect(page.getByLabel('Edit this thought')).toBeFocused();
  await page.getByRole('button', { name: 'Your files' }).click();
  await expect(page.getByRole('heading', { name: 'Your files' })).toBeVisible();
  await expect(page.getByText('Untitled')).toHaveCount(0);
  await page.goto('/files/nope');
  await expect(page).toHaveURL(/\/files$/);
});

test('dragging: one thought alone, the main topic with everything, the board with the view', async ({ page }) => {
  await build(page, 'Party', SMALL);
  const all = ['Party', 'Food', 'Music', 'Bread', 'Cheese', 'Band'], where = async () => Object.fromEntries(await Promise.all(all.map(async (n) => [n, await spot(page, n)] as const)));
  let was = await where();
  await drag(page, was.Food, { x: was.Food.x + 40, y: was.Food.y - 120 });
  let now = await where();
  expect(near(now.Food, { x: was.Food.x + 40, y: was.Food.y - 120 })).toBe(true);
  for (const n of all.filter((x) => x !== 'Food')) expect(near(now[n], was[n]), n).toBe(true);
  was = now;
  await drag(page, was.Party, { x: was.Party.x + 60, y: was.Party.y + 50 });
  now = await where();
  for (const n of all) expect(near(now[n], { x: was[n].x + 60, y: was[n].y + 50 }), n).toBe(true);
  await undo(page);
  await undo(page);
  await settle(page);
  was = await where();
  await drag(page, { x: 100, y: 180 }, { x: 150, y: 220 });
  now = await where();
  for (const n of all) expect(near(now[n], { x: was[n].x + 50, y: was[n].y + 40 }), n).toBe(true);
});

test('selecting, editing and the board by mouse', async ({ page }) => {
  await build(page, 'Party', SMALL);
  await thought(page, 'Food').click();
  await expect(thought(page, 'Food')).toHaveAttribute('aria-pressed', 'true');
  await expect(bar(page)).toHaveAttribute('aria-label', 'Add a thought to Food');
  await board(page, 100, 200);
  await expect(thought(page, 'Food')).toHaveAttribute('aria-pressed', 'false');
  await thought(page, 'Food').dblclick();
  await page.keyboard.type('Snacks');
  await page.keyboard.press('Enter');
  await expect(thought(page, 'Snacks')).toBeFocused();
  await page.keyboard.press('F2');
  await page.keyboard.type('nope');
  await page.keyboard.press('Escape');
  await expect(thought(page, 'Snacks')).toBeFocused();
  await page.mouse.dblclick(1200, 700);
  await page.keyboard.type('Dropped');
  await page.keyboard.press('Enter');
  await settle(page);
  expect(near(await spot(page, 'Dropped'), { x: 1200, y: 700 })).toBe(true);
  await page.mouse.dblclick(200, 200);
  await expect(page.getByLabel('Edit this thought')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Edit this thought')).toHaveCount(0);
  await expect(page.locator('[data-thought]')).toHaveCount(7);
});

test('scrolling pans, ctrl and scroll zooms around the pointer, Fit returns', async ({ page }) => {
  await build(page, 'Party', SMALL);
  const was = await spot(page, 'Food');
  await page.mouse.move(was.x, was.y);
  await page.mouse.wheel(30, 50);
  await settle(page);
  expect(near(await spot(page, 'Food'), { x: was.x - 30, y: was.y - 50 })).toBe(true);
  await page.mouse.wheel(-30, -50);
  await settle(page);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 40);
  await page.keyboard.up('Control');
  await settle(page);
  const small = await spot(page, 'Food');
  expect(near(small, was)).toBe(true);
  expect(small.w).toBeLessThan(was.w);
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await settle(page);
  expect(near(await spot(page, 'Food'), was)).toBe(true);
});

test('the + handle: click, drop on the board, arrow, remove the arrow, join a loose thought', async ({ page }) => {
  await build(page, 'Party', SMALL);
  const plus = page.getByLabel('Add a thought here, or drag to connect');
  const handle = async (name: string) => { await thought(page, name).click(); await settle(page); const b = (await plus.first().boundingBox())!; return { x: b.x + 15, y: b.y + 15 }; };
  await handle('Party');
  await expect(plus).toHaveCount(2);
  await handle('Bread');
  await expect(plus).toHaveCount(1);
  await plus.click();
  await page.keyboard.type('Rye');
  await page.keyboard.press('Enter');
  await expect(thought(page, 'Rye')).toBeVisible();
  await settle(page);

  await drag(page, await handle('Band'), { x: 300, y: 720 });
  await page.keyboard.type('Drums');
  await page.keyboard.press('Enter');
  await settle(page);
  expect(near(await spot(page, 'Drums'), { x: 300, y: 720 })).toBe(true);

  await drag(page, await handle('Cheese'), await spot(page, 'Drums'));
  const a = await spot(page, 'Cheese'), b = await spot(page, 'Drums');
  let found = false;
  for (let t = 0.2; t < 0.85 && !found; t += 0.05) {
    await board(page, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    found = (await page.getByLabel('Remove this arrow').count()) > 0;
  }
  expect(found).toBe(true);
  await page.getByLabel('Remove this arrow').click();
  await expect(page.getByLabel('Remove this arrow')).toHaveCount(0);

  await page.mouse.click(1100, 200, { button: 'right' });
  await wheel(page, 'Thought').click();
  await page.keyboard.type('Loose');
  await page.keyboard.press('Enter');
  await drag(page, await handle('Food'), await spot(page, 'Loose'));
  await page.getByRole('button', { name: 'List', exact: true }).click();
  const rows = await page.locator('[data-thought]').allTextContents();
  expect(rows.indexOf('Loose')).toBeGreaterThan(rows.indexOf('Food'));
  expect(rows.indexOf('Loose')).toBeLessThan(rows.indexOf('Music'));
});

test('every item on the thought wheel', async ({ page }) => {
  await build(page, 'Party', SMALL);
  await open(page, 'Food');
  await wheel(page, 'Add').click();
  await page.keyboard.type('Olives');
  await page.keyboard.press('Enter');
  await expect(thought(page, 'Olives')).toBeVisible();
  await settle(page);

  await open(page, 'Food');
  await wheel(page, 'Duplicate').click();
  await expect(thought(page, 'Food')).toHaveCount(2);
  await undo(page);
  await expect(thought(page, 'Food')).toHaveCount(1);
  await settle(page);

  await open(page, 'Food');
  await wheel(page, 'Comment').click();
  await expect(page.getByLabel('Write a comment')).toBeFocused();
  await page.keyboard.type('Ask Sam');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(thought(page, 'Food')).toBeFocused();
  await page.getByRole('button', { name: '1 comment' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await page.getByLabel('Close comments').click();
  await expect(page.getByRole('button', { name: '1 comment' })).toHaveCount(0);

});

test('every shape', async ({ page }) => {
  await build(page, 'Party', SMALL);
  const path = dots(page, 'Food').locator('path').last(), before = await path.getAttribute('d');
  for (const shape of ['Square', 'Pill', 'Ellipse', 'Hexagon', 'Diamond', 'Underline', 'Text only', 'Rounded']) {
    await open(page, 'Food');
    await wheel(page, 'Shape').click();
    await wheel(page, shape).click();
    if (shape === 'Rounded') await expect(path).toHaveAttribute('d', before!);
    else await expect(path).not.toHaveAttribute('d', before!);
    await settle(page);
  }
});

test('every branch style', async ({ page }) => {
  await build(page, 'Party', SMALL);
  for (const line of ['Straight', 'Elbow', 'Curved', 'Dashed', 'Dotted', 'Solid', 'Thin', 'Thick']) {
    await open(page, 'Food');
    await wheel(page, 'Branch').click();
    await wheel(page, line).click();
    await expect(slice(page, line)).toHaveCount(0);
  }

});

test('colour, tidy and delete on the wheel', async ({ page }) => {
  await build(page, 'Party', SMALL);
  const path = dots(page, 'Food').locator('path').last();
  await open(page, 'Food');
  await wheel(page, 'Color').click();
  await expect(slice(page, '#C35544')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(path).toHaveAttribute('stroke', '#C35544');

  await drag(page, await spot(page, 'Bread'), { x: 1300, y: 700 });
  const far = await spot(page, 'Bread');
  await open(page, 'Food');
  await wheel(page, 'Tidy').click();
  await settle(page);
  expect(near(await spot(page, 'Bread'), far, 20)).toBe(false);

  await open(page, 'Food');
  await wheel(page, 'Delete').click();
  await expect(thought(page, 'Food')).toHaveCount(0);
  await settle(page);

  await open(page, 'Party');
  await expect(slice(page, 'Delete')).toBeDisabled();
  await expect(slice(page, 'Duplicate')).toBeDisabled();
  await board(page, 60, 300);
  await expect(slice(page, 'Add')).toHaveCount(0);
});

test('the full colour grid is one undo step', async ({ page }) => {
  await build(page, 'Party', SMALL);
  const path = dots(page, 'Food').locator('path').last();
  await open(page, 'Food');
  await wheel(page, 'Color').click();
  await slice(page, 'More colours and hex code').click();
  await page.getByLabel('#000000').click();
  await page.getByLabel('Hex code').fill('12abef');
  await expect(path).toHaveAttribute('stroke', '#12ABEF');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(thought(page, 'Food')).toBeFocused();
  await undo(page);
  await expect(path).toHaveAttribute('stroke', '#69C6B1');
});

test('every item on the board wheel', async ({ page }) => {
  await newMap(page, 'Party');
  await expect(page.getByText('Right-click anywhere for more')).toBeVisible();
  for (const [kind, x, y] of [['Main topic', 300, 250], ['Thought', 1100, 250], ['Text', 1100, 600]] as const) {
    await page.mouse.click(x, y, { button: 'right' });
    await wheel(page, kind).click();
    await page.keyboard.type('My ' + kind);
    await page.keyboard.press('Enter');
    await settle(page);
    expect(near(await spot(page, 'My ' + kind), { x, y })).toBe(true);
  }
  await expect(page.getByText('Right-click anywhere for more')).toHaveCount(0);
  await expect(dots(page, 'My Text').locator('path').last()).toHaveAttribute('fill', 'none');
  await drag(page, await spot(page, 'My Text'), { x: 1100, y: 260 });
  await page.mouse.click(300, 600, { button: 'right' });
  await wheel(page, 'Tidy all').click();
  await settle(page);
  expect(near(await spot(page, 'My Text'), await spot(page, 'My Thought'), 20)).toBe(false);
  await page.mouse.click(300, 650, { button: 'right' });
  await wheel(page, 'Fit').click();
  await page.mouse.click(300, 650, { button: 'right' });
  await wheel(page, 'Speak').click();
  await expect(page.getByText('Add your AI key to use the mic')).toBeVisible();
});

test('the keyboard alone', async ({ page }) => {
  await build(page, 'Party', SMALL);
  await thought(page, 'Food').focus();
  await page.keyboard.press('Enter');
  const was = await spot(page, 'Food');
  await page.keyboard.press('ArrowRight');
  await settle(page);
  expect((await spot(page, 'Food')).x).toBeGreaterThan(was.x + 8);
  await page.keyboard.press('ControlOrMeta+d');
  await expect(thought(page, 'Food')).toHaveCount(2);
  await settle(page);
  await page.keyboard.press('Delete');
  await expect(thought(page, 'Food')).toHaveCount(1);
  await expect(thought(page, 'Party')).toBeFocused();
  await thought(page, 'Food').focus();
  await page.keyboard.press('Shift+F10');
  await expect(slice(page, 'Add')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(slice(page, 'Duplicate')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(slice(page, 'Close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(thought(page, 'Food')).toBeFocused();
  // undo works with nothing focused, but not inside a text field
  await bar(page).click();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(thought(page, 'Food')).toHaveCount(1);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press('ControlOrMeta+z');
  await expect(thought(page, 'Food')).toHaveCount(2);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(thought(page, 'Food')).toHaveCount(1);
});

test('sprint and list share the same thoughts', async ({ page }) => {
  await build(page, 'Party', SMALL);
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await expect(page).toHaveURL(/view=sprint/);
  await expect(page.getByRole('timer')).toHaveText('3:00');
  await add(page, 'Lights', 'Cake');
  await expect(page.getByRole('timer')).toHaveText('2:58', { timeout: 4000 });
  await page.getByRole('button', { name: 'Your files' }).click();
  await page.getByRole('button', { name: /Party/ }).click();
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Put these on the map' }).click();
  await expect(thought(page, 'From the sprint')).toBeVisible();
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await thought(page, 'Cake').dblclick();
  await page.keyboard.type('Pie');
  await page.keyboard.press('Enter');
  await expect(thought(page, 'Pie')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+d');
  await expect(thought(page, 'Pie')).toHaveCount(2);
  await page.keyboard.press('Delete');
  await expect(thought(page, 'Pie')).toHaveCount(1);
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(thought(page, 'Pie')).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  for (let i = 0; i < 4; i++) await undo(page);
  await expect(thought(page, 'From the sprint')).toHaveCount(0);
  await page.goBack(); // no history steps for views
  await expect(page.getByRole('heading', { name: 'Your files' })).toBeVisible();
});

test('a selected thought has one outline, and Tab still shows where you are', async ({ page }) => {
  await newMap(page, 'Party');
  const outline = (name: string) => thought(page, name).evaluate((b) => getComputedStyle(b).outlineStyle);
  await add(page, 'Food');
  for (const view of ['Map', 'List']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await thought(page, 'Party').dblclick();
    await page.keyboard.press('Enter');
    await expect(thought(page, 'Party')).toBeFocused();
    expect(await outline('Party')).toBe('none');
    await page.keyboard.press('Tab');
    await expect(thought(page, 'Food')).toBeFocused();
    expect(await outline('Food')).toBe('solid');
  }
});

test('click the timer to set how long a sprint is', async ({ page }) => {
  await newMap(page, 'Party');
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  const timer = page.getByRole('timer'), field = page.getByLabel('Minutes and seconds');
  const type = async (text: string, key: string) => { await timer.getByRole('button').click(); await expect(field).toBeFocused(); await page.keyboard.type(text); await page.keyboard.press(key); };
  await type('5', 'Enter');
  await expect(timer).toHaveText('5:00');
  await expect(timer.getByRole('button')).toBeFocused();
  await type('9:00', 'Escape');
  await expect(timer).toHaveText('5:00');
  await type('0', 'Enter'); // not a length, so nothing changes
  await expect(timer).toHaveText('5:00');
  await add(page, 'Lights');
  await expect(timer).toHaveText('4:58', { timeout: 4000 });
  await type('1:30', 'Tab'); // the clock carries on from the new time
  await expect(timer).toHaveText('1:28', { timeout: 4000 });
  await page.getByRole('button', { name: 'Put these on the map' }).click();
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await expect(timer).toHaveText('1:30');
  await page.reload();
  await expect(timer).toHaveText('1:30');
});

test('opening and leaving a file never waits for the server', async ({ page, context }) => {
  await newMap(page, 'Party');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Your files' }).click();
  await expect(page).toHaveTitle('Your files · Symaptic');
  await page.getByRole('button', { name: /Party/ }).click();
  await expect(thought(page, 'Party')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Your files' })).toBeVisible();
  await page.goForward();
  await expect(thought(page, 'Party')).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(thought(page, 'Party')).toBeVisible();
});

test('reduced motion puts everything straight in place', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await newMap(page, 'Still');
  await add(page, 'One');
  await page.waitForTimeout(60);
  const at = await spot(page, 'One');
  await page.waitForTimeout(400);
  expect(near(await spot(page, 'One'), at, 0.5)).toBe(true);
  await page.goto('/');
  const shot = async () => page.locator('canvas').screenshot();
  await page.waitForTimeout(500);
  const first = await shot();
  await page.waitForTimeout(700);
  expect((await shot()).equals(first)).toBe(true);
});

test('dragging does not make React render', async ({ page }) => {
  await build(page, 'Party', ROOFTOP);
  await thought(page, 'Open-air cinema').click();
  await settle(page);
  await page.evaluate(() => {
    const w = window as unknown as { changes: number };
    w.changes = 0;
    new MutationObserver((l) => { w.changes += l.filter((m) => m.type === 'childList' || m.attributeName !== 'style').length; }).observe(document.querySelector('[data-board]')!, { subtree: true, childList: true, attributes: true });
  });
  const p = await spot(page, 'Open-air cinema');
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 100, p.y + 80, { steps: 20 });
  expect(await page.evaluate(() => (window as unknown as { changes: number }).changes)).toBe(0);
  await page.mouse.up();
});
