import { expect, test } from '@playwright/test';
import profile from '../src/data/profile.json' with { type: 'json' };

const pages = ['/', ...profile.projects.map((p) => `/projects/${p.slug}/`)];
const sections = ['about', 'skills', 'experience', 'projects', 'education', 'contact'];

for (const path of pages) {
  test(`${path} loads without errors, one h1, and complete metadata`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response!.status()).toBe(200);
    expect(errors).toEqual([]);

    await expect(page.locator('h1')).toHaveCount(1);
    const levels = await page.locator('h1, h2, h3').evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
    levels.forEach((l, i) => expect(l - (levels[i - 1] ?? 0), `heading ${i} skips a level`).toBeLessThanOrEqual(1));

    expect((await page.title()).length).toBeGreaterThan(10);
    for (const selector of ['meta[name=description]', 'meta[property="og:title"]', 'meta[property="og:description"]', 'meta[name="twitter:card"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', /.{10,}/);
    }
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://ayushkumar1-2.github.io${path}`);
  });

  test(`${path} opens external links safely`, async ({ page }) => {
    await page.goto(path);
    const links = await page.locator('a[href^="http"]').evaluateAll((els) => els.map((a) => ({ href: a.getAttribute('href')!, rel: a.getAttribute('rel') })));
    expect(links.length).toBeGreaterThan(0);
    for (const { href, rel } of links) {
      expect(new URL(href).protocol, href).toBe('https:');
      expect(rel, href).toBe('noopener noreferrer');
    }
  });

  for (const width of [320, 375, 768, 1440]) {
    test(`${path} has no sideways scroll or clipped text at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const clipped = await page.locator('h1, h2, h3, p, li, .btn, .link, .email').evaluateAll((els) => els.filter((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return e.getClientRects().length > 0 && range.getBoundingClientRect().right > innerWidth - 8;
      }).map((e) => e.textContent!.trim().slice(0, 40)));
      expect(clipped).toEqual([]);
    });
  }
}

test('every section renders with content', async ({ page }) => {
  await page.goto('/');
  for (const id of ['hero', ...sections]) {
    await expect(page.locator(`#${id}`)).toBeVisible();
    expect((await page.locator(`#${id}`).innerText()).length, id).toBeGreaterThan(40);
  }
  await expect(page.locator('.tile')).toHaveCount(profile.coverage.flatMap((r) => r.checks).length);
  await expect(page.locator('#projects .card')).toHaveCount(profile.projects.length);
});

test('header links scroll to their section and mark it as current', async ({ page }) => {
  await page.goto('/');
  for (const id of sections) {
    const link = page.locator(`.nav a[href="#${id}"]`);
    await link.click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
    await expect(link, `${id} is highlighted`).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.nav [aria-current]')).toHaveCount(1);
  }
});

test('the highlight follows normal scrolling', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.nav [aria-current]')).toHaveCount(0);
  for (const id of sections) {
    await page.locator(`#${id}`).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 80));
    await expect(page.locator(`.nav a[href="#${id}"]`)).toHaveAttribute('aria-current', 'true');
  }
});

test('every project card opens its case study', async ({ page }) => {
  for (const project of profile.projects) {
    await page.goto('/');
    await page.getByRole('link', { name: project.title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/projects/${project.slug}/$`));
    await expect(page.locator('h1')).toHaveText(project.title);
    for (const heading of ['Problem', 'My approach', 'Outcome']) await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
});

test('the resume downloads as a PDF', async ({ page, request }) => {
  await page.goto('/');
  for (const link of await page.locator('a[download]').all()) await expect(link).toHaveAttribute('href', '/Ayush-Kumar-Resume.pdf');
  const response = await request.get('/Ayush-Kumar-Resume.pdf');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('the theme follows the system, can be switched, and is remembered', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  const html = page.locator('html');
  const toggle = page.getByRole('button', { name: 'Dark theme' });
  await page.goto('/');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.goto(`/projects/${profile.projects[0].slug}/`);
  await expect(html).toHaveAttribute('data-theme', 'light');
  await context.close();
});

test('an unknown address shows the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page/');
  expect(response!.status()).toBe(404);
  await page.getByRole('link', { name: 'Go to the homepage' }).click();
  await expect(page.locator('#hero')).toBeVisible();
});

test('crawlers and link previews get what they need', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of pages) expect(sitemap).toContain(`<loc>https://ayushkumar1-2.github.io${path}</loc>`);
  expect(await (await request.get('/robots.txt')).text()).toContain('/sitemap.xml');
  await page.goto('/');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  const response = await request.get(new URL(image!).pathname);
  expect(response.headers()['content-type']).toBe('image/png');
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});
