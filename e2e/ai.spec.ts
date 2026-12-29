import { expect, test, type Page } from '@playwright/test';
import { add, bar, build, newMap, saveKey, thought } from './helpers';

// OpenAI is never called: our own routes are answered here.
type Reply = { status?: number; body: unknown; wait?: number };
async function fake(page: Page, route: string, ...replies: Reply[]) {
  const calls: { body: string | null; key?: string }[] = [];
  await page.route('**/api/ai/' + route, async (r) => {
    const reply = replies[Math.min(calls.length, replies.length - 1)];
    calls.push({ body: r.request().postData(), key: r.request().headers()['x-ai-key'] });
    if (reply.wait) await new Promise((done) => setTimeout(done, reply.wait));
    await r.fulfill({ status: reply.status ?? 200, json: reply.body }).catch(() => {});
  });
  return calls;
}
const HEARD = { body: { text: 'bread and a band' } };
const groups = (...g: unknown[]) => ({ body: { title: null, groups: g } });
const SORTED = groups({ parentId: null, name: 'Fun', thoughts: ['Band', 'Dancing'] }, { parentId: 'root', name: null, thoughts: ['Bread'] });
const err = (code: string, status = 500): Reply => ({ status, body: { error: code } });
const organize = (page: Page) => page.getByRole('button', { name: 'Organize' });
const speak = async (page: Page) => { await page.getByLabel('Speak your thoughts').click(); await expect(organize(page)).toBeEnabled({ timeout: 8000 }); await page.waitForTimeout(300); };
const onlyParty = (page: Page) => expect(page.locator('[data-thought]')).toHaveText(['Party']);

test('the key: refused, no connection, kept, removed', async ({ page }) => {
  const calls = await fake(page, 'check', err('bad_key', 401), err('failed'), { body: { ok: true } });
  await page.goto('/files');
  await page.getByLabel('Settings').click();
  const field = page.getByLabel('AI key');
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('type', 'password');
  await field.fill('sk-wrong-9999');
  await field.press('Enter');
  await expect(page.getByText('That key didn’t work. Check it and try again.')).toBeVisible();
  await expect(field).toHaveValue('sk-wrong-9999');
  expect(await page.evaluate(() => localStorage.getItem('symaptic.ai.key'))).toBeNull();
  await field.press('Enter');
  await expect(page.getByText('Couldn’t check the key. Try again in a moment.')).toBeVisible();
  await field.fill('sk-right-1234');
  await field.press('Enter');
  await expect(page.getByText('Connected …1234')).toBeVisible();
  expect(calls[2].key).toBe('sk-right-1234');
  expect(await page.evaluate(() => localStorage.getItem('symaptic.ai.key'))).toBe('sk-right-1234');
  await page.getByRole('button', { name: 'Remove' }).click();
  expect(await page.evaluate(() => localStorage.getItem('symaptic.ai.key'))).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Settings', { exact: true })).toBeFocused();
});

test('speech onto this map, with an Undo that only undoes the speech', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'transcribe', HEARD);
  const calls = await fake(page, 'organize', SORTED);
  await newMap(page, 'Party');
  await speak(page);
  await organize(page).click();
  await expect(page.getByText('Added 3 thoughts')).toBeVisible();
  for (const t of ['Fun', 'Band', 'Dancing', 'Bread']) await expect(thought(page, t)).toBeVisible();
  expect(JSON.parse(calls[0].body!)).toEqual({ transcript: 'bread and a band', target: 'this', items: [{ id: 'root', parent: null, text: 'Party' }] });
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(thought(page, 'Fun')).toHaveCount(0);
  await expect(thought(page, 'Party')).toBeVisible();
});

test('Undo leaves the message as soon as something else is edited', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'transcribe', HEARD);
  await fake(page, 'organize', SORTED);
  await newMap(page, 'Party');
  await speak(page);
  await organize(page).click();
  const undo = page.getByRole('status').getByRole('button', { name: 'Undo' });
  await expect(undo).toBeVisible();
  await add(page, 'Later');
  await expect(undo).toHaveCount(0);
});

test('speech into a new map leaves the old one alone', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'transcribe', HEARD);
  await fake(page, 'organize', { body: { title: 'Street party', groups: [{ parentId: null, name: 'Fun', thoughts: ['Band', 'Dancing'] }] } });
  await newMap(page, 'Party');
  await speak(page);
  await page.getByRole('button', { name: 'New map' }).click();
  await organize(page).click();
  await expect(page.getByText('New map with 2 thoughts')).toBeVisible();
  await expect(thought(page, 'Street party')).toBeVisible();
  await expect(thought(page, 'Dancing')).toBeVisible();
  await page.getByRole('button', { name: 'Your files' }).click();
  await page.getByRole('button', { name: /^Party/ }).click();
  await expect(page.locator('[data-thought]')).toHaveCount(1);
});

test('speech in Sprint becomes chips and does not start the clock', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'transcribe', HEARD);
  const calls = await fake(page, 'organize', groups({ parentId: null, name: null, thoughts: ['Band', 'Bread'] }));
  await newMap(page, 'Party');
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await speak(page);
  await expect(page.getByRole('button', { name: 'New map' })).toHaveCount(0);
  await organize(page).click();
  await expect(page.getByRole('listitem')).toHaveText(['Band', 'Bread']);
  expect(JSON.parse(calls[0].body!)).toMatchObject({ target: 'sprint', items: [] });
  await page.waitForTimeout(1200);
  await expect(page.getByRole('timer')).toHaveText('3:00');
});

const MESSAGES: Record<string, string> = {
  no_credit: 'Your AI account is out of credit.', busy: 'The AI is busy. Try again in a moment.', offline: 'No connection. Your words are still here.',
  too_large: 'That recording is too long. Try a shorter one.', nothing_heard: 'I didn’t catch anything. Try again, or type it.', failed: 'That didn’t work. Your words are still here.',
};
for (const [code, message] of Object.entries(MESSAGES)) {
  test(`${code}: the words or the recording are kept`, async ({ page }) => {
    await saveKey(page);
    const twice = ['busy', 'offline'].includes(code) ? 2 : 1;
    const heard = await fake(page, 'transcribe', ...Array(twice).fill(err(code)), HEARD);
    const sorted = await fake(page, 'organize', ...Array(twice).fill(err(code)), SORTED);
    await newMap(page, 'Party');
    await speak(page);
    await organize(page).click();
    await expect(page.getByText(message)).toBeVisible();
    expect(heard).toHaveLength(twice);
    await page.getByRole('button', { name: 'Try again' }).click();
    if (code === 'too_large' || code === 'nothing_heard') { // these need a new recording
      await expect(organize(page)).toBeEnabled({ timeout: 8000 });
      await page.waitForTimeout(300);
      await organize(page).click();
    }
    await expect(page.getByRole('textbox', { name: message })).toHaveValue('bread and a band');
    expect(sorted).toHaveLength(twice);
    await organize(page).click();
    await expect(thought(page, 'Dancing')).toBeVisible();
  });
}

test('bad_key asks for a new key, then carries on with the same words', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'check', { body: { ok: true } });
  await fake(page, 'transcribe', HEARD);
  await fake(page, 'organize', err('bad_key', 401), SORTED);
  await newMap(page, 'Party');
  await speak(page);
  await organize(page).click();
  await expect(page.getByText('Your AI key stopped working. Add a new one.')).toBeVisible();
  await page.getByLabel('AI key').fill('sk-new');
  await page.keyboard.press('Enter');
  await expect(thought(page, 'Dancing')).toBeVisible();
});

test('no mic: type it instead', async ({ page }) => {
  await saveKey(page);
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError')); });
  await fake(page, 'organize', SORTED);
  await newMap(page, 'Party');
  await page.getByLabel('Speak your thoughts').click();
  const box = page.getByRole('textbox', { name: 'No mic here, so type it the way you’d say it' });
  await expect(box).toBeFocused();
  await box.fill('bread, band');
  await organize(page).click();
  await expect(page.getByText('Added 3 thoughts')).toBeVisible();
});

test('cancelling at every step changes nothing and lets go of the mic', async ({ page }) => {
  await saveKey(page);
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices), tracks: MediaStreamTrack[] = ((window as unknown as { tracks: MediaStreamTrack[] }).tracks = []);
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); tracks.push(...s.getTracks()); return s; };
  });
  await fake(page, 'transcribe', { ...HEARD, wait: 700 }, HEARD);
  await fake(page, 'organize', { ...SORTED, wait: 700 }, err('failed'));
  await newMap(page, 'Party');
  const quiet = async () => {
    await page.waitForTimeout(900);
    await onlyParty(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.every((t) => t.readyState === 'ended'))).toBe(true);
  };
  await speak(page);
  await page.keyboard.press('Escape');
  await quiet();
  await expect(page.getByLabel('Speak your thoughts')).toBeFocused();
  for (const [step] of [['Writing down what you said'], ['Sorting your thoughts']]) {
    await speak(page);
    await organize(page).click();
    await expect(page.getByText(step)).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await quiet();
  }
  await speak(page);
  await organize(page).click();
  await expect(page.getByRole('textbox', { name: /Your words are still here/ })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await quiet();
});

test('a reply that arrives after leaving the file is dropped', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'transcribe', HEARD);
  await fake(page, 'organize', { ...SORTED, wait: 800 });
  await newMap(page, 'Party');
  await speak(page);
  await organize(page).click();
  await expect(page.getByText('Sorting your thoughts')).toBeVisible();
  await page.getByRole('button', { name: 'Your files' }).click();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: /^Party/ }).click();
  await onlyParty(page);
});

test('I’m stuck: real map, never repeats, learns, and has nothing built in', async ({ page }) => {
  await saveKey(page);
  const calls = await fake(page, 'nudge', { body: { questions: ['Q one?', 'Q two?', 'Q three?'] } }, { body: { questions: ['Q one?', 'q TWO', 'Q four?'] } }, err('failed'));
  await build(page, 'Party', { Food: ['Bread'] });
  await thought(page, 'Food').click();
  const stuck = page.getByRole('button', { name: 'I’m stuck' }), field = bar(page);
  await stuck.click();
  await expect(field).toHaveAttribute('placeholder', 'Q one?');
  const sent = JSON.parse(calls[0].body!), food = sent.items.find((n: { text: string }) => n.text === 'Food');
  expect(sent.items.map((n: { text: string }) => n.text)).toEqual(['Party', 'Food', 'Bread']);
  expect(sent.selectedId).toBe(food.id);
  expect(sent.recentIds).toHaveLength(2);
  await stuck.click();
  await expect(field).toHaveAttribute('placeholder', 'Q two?');
  expect(calls).toHaveLength(1);
  await add(page, 'Soup');
  await expect(field).toHaveAttribute('placeholder', 'Type a thought');
  await stuck.click();
  await expect(field).toHaveAttribute('placeholder', 'Q three?');
  await stuck.click();
  await expect(field).toHaveAttribute('placeholder', 'Q four?');
  expect(JSON.parse(calls[1].body!).asked).toEqual([{ text: 'Q one?', worked: false }, { text: 'Q two?', worked: true }, { text: 'Q three?', worked: false }]);
  await stuck.click();
  await expect(page.getByText('Couldn’t think of a question. Try again.')).toBeVisible();
  await expect(field).toHaveAttribute('placeholder', 'Type a thought');
});

test('I’m stuck: typing while it thinks keeps the text, and no key opens the key panel', async ({ page }) => {
  await fake(page, 'check', { body: { ok: true } });
  await fake(page, 'nudge', { body: { questions: ['Early?'] } }, { body: { questions: ['Late?'] }, wait: 600 });
  await newMap(page, 'Party');
  await page.getByRole('button', { name: 'I’m stuck' }).click();
  await expect(page.getByText('Add your AI key to get unstuck')).toBeVisible();
  await page.getByLabel('AI key').fill('sk-new');
  await page.keyboard.press('Enter');
  await expect(bar(page)).toHaveAttribute('placeholder', 'Early?');
  await page.getByRole('button', { name: 'I’m stuck' }).click();
  await expect(page.getByRole('button', { name: 'Thinking' })).toBeVisible();
  await bar(page).fill('My own');
  await page.waitForTimeout(800);
  await expect(bar(page)).toHaveValue('My own');
  await expect(bar(page)).toHaveAttribute('placeholder', 'Type a thought');
});

test('Space starts the mic, but not while typing or on a button', async ({ page }) => {
  await saveKey(page);
  await fake(page, 'transcribe', HEARD);
  await fake(page, 'organize', SORTED);
  await newMap(page, 'Party');
  const panel = page.getByRole('dialog', { name: 'Speak your thoughts' });
  await bar(page).fill('one');
  await bar(page).press('Space');
  await expect(bar(page)).toHaveValue('one ');
  await bar(page).fill('');
  await page.getByRole('button', { name: 'Fit', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(panel).toHaveCount(0);
  // on a thought
  await thought(page, 'Party').click();
  await page.keyboard.press('Space');
  await expect(organize(page)).toBeEnabled({ timeout: 8000 });
  await page.waitForTimeout(1200);
  await page.keyboard.press('Space'); // a second press must not restart the recording
  await expect(page.getByRole('timer', { name: 'Recording time' })).not.toHaveText('0:00');
  await organize(page).click();
  await expect(thought(page, 'Dancing')).toBeVisible();
  // on the empty board, and in Sprint
  for (const view of ['Map', 'Sprint']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await page.mouse.click(60, 200);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.keyboard.press('Space');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
  }
});
