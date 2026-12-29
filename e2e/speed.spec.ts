import { expect, test } from '@playwright/test';
import { newMap, saveKey, settle, spot } from './helpers';

test('a 300-thought map: work per frame while dragging and zooming', async ({ page, context }) => {
  test.setTimeout(50_000);
  await saveKey(page);
  // Counts how often the board draws in one frame. More than once means two loops are running.
  await page.addInitScript(() => {
    const w = window as unknown as { most: number }, real = CanvasRenderingContext2D.prototype.clearRect;
    let seen = 0, frame = 0;
    w.most = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...a) {
      const now = document.timeline.currentTime as number;
      seen = now === frame ? seen + 1 : 1;
      frame = now;
      w.most = Math.max(w.most, seen);
      return real.apply(this, a);
    };
  });
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('none')); });
  let round = 0;
  await page.route('**/api/ai/organize', (r) => {
    round++;
    return r.fulfill({ json: { title: null, groups: [0, 1, 2, 3].map((b) => ({ parentId: null, name: `Branch ${round}.${b}`, thoughts: Array.from({ length: 10 }, (_, i) => `Thought ${round} ${b} ${i}`) })) } });
  });
  await newMap(page, 'Big');
  for (let i = 0; i < 7; i++) {
    await page.getByLabel('Speak your thoughts').click();
    await page.getByRole('textbox', { name: /No mic/ }).fill('x');
    await page.getByRole('button', { name: 'Organize' }).click();
    await expect(page.getByText(`Branch ${i + 1}.3`)).toBeAttached();
  }
  expect(await page.locator('[data-thought]').count()).toBeGreaterThan(300);
  await page.waitForTimeout(6000); // the last ones are still arriving
  await settle(page);
  expect(await page.evaluate(() => (window as unknown as { most: number }).most)).toBe(1);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const read = async () => { const { metrics } = await cdp.send('Performance.getMetrics'); const m = Object.fromEntries(metrics.map((x) => [x.name, x.value])); return m.ScriptDuration + m.LayoutDuration + m.RecalcStyleDuration; };
  const frames = () => page.evaluate(() => (window as unknown as { frames: number }).frames);
  await page.evaluate(() => { const w = window as unknown as { frames: number }; w.frames = 0; const f = () => { w.frames++; requestAnimationFrame(f); }; f(); });
  const run = async (name: string, act: () => Promise<void>) => {
    const t = Date.now(), w = await read(), f = await frames();
    await act();
    const n = (await frames()) - f, ms = (((await read()) - w) * 1000) / n;
    console.log(`${name}: ${ms.toFixed(1)} ms of work per frame, ${Math.round((n * 1000) / (Date.now() - t))} frames per second here`);
    expect(ms).toBeLessThan(10);
  };
  const p = await spot(page, 'Big');
  await run('drag', async () => {
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    for (let i = 0; i < 60; i++) { await page.mouse.move(p.x + Math.sin(i / 8) * 150, p.y + Math.cos(i / 8) * 90); await page.waitForTimeout(16); }
    await page.mouse.up();
  });
  await run('zoom', async () => {
    await page.keyboard.down('Control');
    for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, i < 30 ? -14 : 14); await page.waitForTimeout(16); }
    await page.keyboard.up('Control');
  });
});
