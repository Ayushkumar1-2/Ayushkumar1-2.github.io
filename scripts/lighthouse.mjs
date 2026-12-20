// Scores the built site on mobile and desktop, and fails below 95 or over the LCP and CLS budgets.
// Run with: npm run lighthouse (after npm run build)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { preview } from 'astro';
import { chromium } from '@playwright/test';
import { launch } from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';

const scripts = [...readFileSync('dist/index.html', 'utf8').matchAll(/<script(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)];
const jsSize = scripts.reduce((n, [, code]) => n + Buffer.byteLength(code), 0) + readdirSync('dist/_astro').filter((f) => f.endsWith('.js')).reduce((n, f) => n + statSync(`dist/_astro/${f}`).size, 0);
console.log(`JavaScript: ${(jsSize / 1024).toFixed(1)} KB (budget 50 KB)`);
const server = await preview({ root: '.', server: { port: 4323 }, logLevel: 'error' });
const chrome = await launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new'] });
let failed = jsSize > 50 * 1024;
for (const path of ['/', '/projects/flaky-test-predictor/']) {
  for (const device of ['mobile', 'desktop']) {
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push((await lighthouse(`http://localhost:4323${path}`, { port: chrome.port, logLevel: 'error' }, device === 'desktop' ? desktopConfig : undefined)).lhr);
    const lhr = runs.sort((a, b) => a.categories.performance.score - b.categories.performance.score)[1]; // median of three
    const scores = Object.values(lhr.categories).filter((c) => c.score !== null).map((c) => [c.title, Math.round(c.score * 100)]);
    const lcp = lhr.audits['largest-contentful-paint'].numericValue;
    const cls = lhr.audits['cumulative-layout-shift'].numericValue;
    const ok = scores.every(([, s]) => s >= 95) && lcp < 2000 && cls < 0.05;
    failed ||= !ok;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${device.padEnd(7)} ${path}  ${scores.map(([n, s]) => `${n} ${s}`).join(', ')}, LCP ${(lcp / 1000).toFixed(2)}s, CLS ${cls.toFixed(3)}`);
    for (const audit of Object.values(lhr.audits)) {
      if (audit.score !== null && audit.score < 0.9 && audit.scoreDisplayMode === 'binary') console.log(`       ${audit.id}: ${audit.title}`);
    }
  }
}
chrome.kill();
await server.stop();
process.exit(failed ? 1 : 0);
