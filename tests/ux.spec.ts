import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import profile from '../src/data/profile.json' with { type: 'json' };

const pages = ['/', ...profile.projects.map((p) => `/projects/${p.slug}/`), '/404.html'];
const phone = { width: 375, height: 812 };
const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement;
  return el.getAttribute('aria-label') ?? el.innerText.trim();
});

for (const theme of ['light', 'dark'] as const) {
  for (const path of pages) {
    test(`${path} has no accessibility violations in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      for (const viewport of [{ width: 1440, height: 900 }, phone]) {
        await page.setViewportSize(viewport);
        await page.goto(path);
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
        expect(violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
      }
    });
  }
}

test('everything can be reached and seen with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  const total = await page.locator('a[href], button').evaluateAll((els) => els.filter((e) => (e as HTMLElement).checkVisibility({ visibilityProperty: true })).length);
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('Skip to content');
  const seen = new Set<string>();
  for (let i = 0; i < total; i++) {
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const card = el.closest('.card') as HTMLElement | null;
      const style = getComputedStyle(card ?? el);
      return { key: [...document.querySelectorAll('a, button')].indexOf(el), name: el.innerText, outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 };
    });
    if (info.key < 0) break;
    expect(info.outline, `${info.name} shows a focus ring`).toBe(true);
    seen.add(String(info.key));
    await page.keyboard.press('Tab');
  }
  expect(seen.size).toBeGreaterThanOrEqual(total);
});

test('the skip link moves focus past the header', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await focused(page)).toBe('Download resume');
});

for (const path of pages) {
  test(`${path} has tap targets of at least 44px on a phone`, async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto(path);
    if (path === '/') await page.getByRole('button', { name: 'Menu' }).click();
    const small = await page.locator('a[href], button').evaluateAll((els) => els.flatMap((e) => {
      const el = e as HTMLElement;
      if (!el.getClientRects().length || el.classList.contains('skip')) return [];
      const box = (el.closest('.card') ?? el).getBoundingClientRect();
      return box.height < 43.9 || box.width < 43.9 ? [`${el.innerText || el.getAttribute('aria-label')} ${box.width.toFixed()}x${box.height.toFixed()}`] : [];
    }));
    expect(small).toEqual([]);
  });
}

test('the mobile menu opens, keeps focus inside, and closes', async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeHidden();

  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(nav).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('main')).toHaveJSProperty('inert', true);

  const inHeader = () => page.evaluate(() => !!document.activeElement!.closest('.nav'));
  for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); expect(await inHeader()).toBe(true); }
  for (let i = 0; i < 14; i++) { await page.keyboard.press('Shift+Tab'); expect(await inHeader()).toBe(true); }

  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await expect(page.locator('main')).toHaveJSProperty('inert', false);

  await menu.click();
  await nav.getByRole('link', { name: 'Projects' }).click();
  await expect(nav).toBeHidden();
  await expect(page.locator('#projects h2')).toBeInViewport();
});

test('opening the mobile menu does not move the page', async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto('/');
  const before = await page.locator('h1').boundingBox();
  await page.getByRole('button', { name: 'Menu' }).click();
  expect(await page.locator('h1').boundingBox()).toEqual(before);
});

test('"Copy email" copies the address and confirms it', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(baseURL!).origin });
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy email' }).click();
  await expect(page.getByRole('status')).toHaveText('Email copied');
  await expect(page.locator('.toast')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.links.email);
  await expect(page.locator('.toast')).toBeHidden({ timeout: 5000 });
});

test('"Copy email" says so when the browser blocks it', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy email' }).click();
  await expect(page.getByRole('status')).toContainText('blocked copying');
});

test('back to top appears after scrolling and returns to the top', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('link', { name: 'Back to top' });
  await expect(button).toBeHidden();
  await page.locator('#projects').scrollIntoViewIfNeeded();
  await button.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('nothing moves when reduced motion is requested', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  await expect(page.locator('.sum')).toHaveCSS('opacity', '1');
});

test('the hero animation finishes within 3 seconds', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.goto('/');
  const longest = await page.evaluate(() => Math.max(...document.querySelector('.map')!.getAnimations({ subtree: true }).map((a) => Number(a.effect!.getComputedTiming().endTime))));
  expect(longest).toBeGreaterThan(0);
  expect(longest).toBeLessThanOrEqual(3000);
  await context.close();
});

for (const viewport of [{ width: 1440, height: 900 }, phone]) {
  test(`the site works without JavaScript at ${viewport.width}px`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport, colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Projects' })).toBeVisible();
    await expect(page.locator('.sum')).toBeVisible();
    await expect(page.locator('#contact .email')).toBeVisible();
    await expect(page.locator('.menu, .theme, .copy').filter({ visible: true })).toHaveCount(0);
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 27, 43)');
    await context.close();
  });
}
