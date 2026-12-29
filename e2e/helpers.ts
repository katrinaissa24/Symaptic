import { expect, type Page } from '@playwright/test';

export const ROOFTOP: Record<string, string[]> = {
  'Open-air cinema': ['Borrow a projector', 'Blankets, not chairs', 'Popcorn cart'],
  'Rooftop garden': ['Herbs for the café', 'Volunteer Saturdays'],
  'Small concerts': ['Acoustic only', 'Student bands'],
  'Who says yes?': ['Building owner', 'Ask the neighbours'],
};
export const thought = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const bar = (page: Page) => page.locator('form input');

export async function newMap(page: Page, topic: string) {
  await page.goto('/files');
  await page.getByRole('button', { name: 'Start a new map' }).click();
  const field = page.getByLabel('Edit this thought');
  await expect(field).toBeFocused();
  await field.fill(topic);
  await field.press('Enter');
  await expect(thought(page, topic)).toBeVisible();
}
export async function add(page: Page, ...texts: string[]) {
  for (const t of texts) { await bar(page).fill(t); await bar(page).press('Enter'); }
}
/** Builds a map by hand, the way a person would. */
export async function build(page: Page, topic: string, tree: Record<string, string[]>) {
  await newMap(page, topic);
  await add(page, ...Object.keys(tree));
  for (const [branch, kids] of Object.entries(tree)) {
    await thought(page, branch).click();
    await add(page, ...kids);
  }
  await board(page, 80, 160);
  await page.keyboard.press('Shift+F10');
  await wheel(page, 'Tidy all').click();
  await settle(page);
}
export const board = (page: Page, x: number, y: number) => page.mouse.click(x, y);
export const slice = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });
/** Clicks a slice on its label. Every slice is a 300px square clipped to a wedge, so its centre is not its own. */
export const wheel = (page: Page, name: string) => slice(page, name).locator('span');
/** Waits until nothing on the board is moving. */
export async function settle(page: Page) {
  await page.waitForTimeout(80);
  await page.waitForFunction(() => {
    const w = window as unknown as { was?: string; same?: number };
    const now = [...document.querySelectorAll<HTMLElement>('[data-board] div')].map((e) => e.style.transform).join();
    w.same = now === w.was ? (w.same ?? 0) + 1 : 0;
    w.was = now;
    return w.same > 6;
  });
}
export const spot = async (page: Page, name: string) => { const b = (await thought(page, name).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width }; };
export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await settle(page);
}
export const saveKey = (page: Page) => page.addInitScript(() => localStorage.setItem('symaptic.ai.key', 'sk-test-abcd'));
