// Checks links in the built site. Run with: npm run links, or npm run links -- --external
// External links are left out of CI, so another site's downtime can't block a deploy.
import { LinkChecker } from 'linkinator';

const external = process.argv.includes('--external');
// LinkedIn refuses automated requests. Streamlit needs cookies, so it only opens in a browser.
const skip = /linkedin\.com|streamlit\.app|ayushkumar1-2\.github\.io/i;
const isLocal = (url) => /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(url) || !/^https?:/.test(url);

const { links } = await new LinkChecker().check({
  path: 'dist',
  recurse: true,
  linksToSkip: async (url) => !isLocal(url) && (!external || skip.test(url)),
});
const checked = links.filter((l) => l.state !== 'SKIPPED');
const broken = links.filter((l) => l.state === 'BROKEN');
console.log(`Checked ${checked.length} links, skipped ${links.length - checked.length}, broken ${broken.length}.`);
broken.forEach((l) => console.error(`${l.status} ${l.url} (on ${l.parent})`));
if (checked.length < 15) {
  console.error('Too few links were found, so the check itself is probably broken.');
  process.exit(1);
}
process.exit(broken.length ? 1 : 0);
