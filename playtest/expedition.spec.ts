// Walks, warps and lands in a real browser, and fails on any page error (extra item I10).
import { expect, test, type Page } from '@playwright/test';

type Snap = {
  phase: string;
  viewMode: string;
  planetIndex: number;
  system: string;
  planets: number;
  engine: { frames: number; viewMode: string; dir: [number, number, number]; alt: number; contextLost: boolean } | null;
};

const snap = (page: Page) => page.evaluate(() => (window as unknown as { __aimPlaytest: { state(): Snap } }).__aimPlaytest.state());
const call = (page: Page, fn: 'jump' | 'land', ...args: number[]) =>
  page.evaluate(
    ([f, a]) => {
      const t = (window as unknown as { __aimPlaytest: Record<string, (...n: number[]) => void> }).__aimPlaytest;
      t[f as string](...(a as number[]));
    },
    [fn, args] as const,
  );

async function framesAdvance(page: Page) {
  const before = (await snap(page)).engine?.frames ?? 0;
  await expect.poll(async () => (await snap(page)).engine?.frames ?? 0).toBeGreaterThan(before + 5);
}

test('launch, walk, warp and land', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource/i.test(m.text())) errors.push(m.text());
  });

  await page.goto('/?playtest');
  const launch = page.getByRole('button', { name: 'Launch Expedition' });
  await expect(launch).toBeVisible({ timeout: 60_000 });
  await launch.click();
  await expect.poll(async () => (await snap(page)).phase).toBe('playing');
  await expect(page.locator('canvas').first()).toBeVisible();
  await framesAdvance(page);

  // Land on the home planet and walk forward for a moment.
  const home = await snap(page);
  await call(page, 'land', home.planetIndex);
  await expect.poll(async () => (await snap(page)).engine?.viewMode).toBe('surface');
  await page.waitForTimeout(1500);
  const start = (await snap(page)).engine!.dir;
  await page.locator('canvas').first().focus().catch(() => {});
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2000);
  await page.keyboard.up('KeyW');
  const end = (await snap(page)).engine!.dir;
  const moved = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  expect(moved, 'the player should move when W is held').toBeGreaterThan(1e-4);

  // Warp to the next system over and arrive in orbit.
  const [sx, sy, sun] = home.system.split(':').map(Number);
  await call(page, 'jump', sx + 1, sy, 0);
  await expect.poll(async () => (await snap(page)).system).toMatch(new RegExp(`^${sx + 1}:${sy}:`));
  await expect.poll(async () => (await snap(page)).engine?.viewMode).toBe('orbit');
  await framesAdvance(page);

  // Warp home again and land.
  await call(page, 'jump', sx, sy, sun);
  await expect.poll(async () => (await snap(page)).system).toBe(home.system);
  await call(page, 'land', home.planetIndex);
  await expect.poll(async () => (await snap(page)).engine?.viewMode).toBe('surface');
  await framesAdvance(page);

  expect((await snap(page)).engine?.contextLost).toBe(false);
  expect(errors, errors.join('\n')).toEqual([]);
});
