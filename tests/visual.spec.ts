import { expect, test } from '@playwright/test';

// Screenshots of each section, so a content edit can't quietly break the layout.
const sections = ['hero', 'about', 'skills', 'experience', 'projects', 'education', 'contact'];

for (const theme of ['light', 'dark'] as const) {
  for (const width of [375, 768, 1440]) {
    test(`sections look right in ${theme} at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      // Sticky and fixed elements would overlap the sections.
      await page.addStyleTag({ content: '.nav { position: static !important } .top, .skip { display: none !important }' });
      for (const id of sections) await expect.soft(page.locator(`#${id}`)).toHaveScreenshot(`${id}-${theme}-${width}.png`);
    });
  }

  test(`header, menu and case study look right in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect.soft(page.locator('.nav')).toHaveScreenshot(`header-${theme}-1440.png`);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect.soft(page).toHaveScreenshot(`menu-${theme}-375.png`);
    await page.goto('/projects/flaky-test-predictor/');
    await page.evaluate(() => document.fonts.ready);
    await expect.soft(page).toHaveScreenshot(`case-study-${theme}-375.png`, { fullPage: true });
  });
}
