const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const root = document.documentElement;

// Theme: follow the system until the visitor chooses, then remember the choice.
const theme = $<HTMLButtonElement>('.theme');
const applyTheme = (dark: boolean) => {
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(dark));
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = dark ? '#0b1b2b' : '#37c983';
};
const savedTheme = () => {
  try { return localStorage.getItem('theme'); } catch { return null; }
};
// The inline script in the page head has already set the theme, so only the button needs updating.
theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
theme.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  applyTheme(dark);
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage blocked: applies to this page only */ }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!savedTheme()) applyTheme(e.matches);
});

// Mobile menu: the page behind is inert and focus stays in the header while it is open.
const header = $('.nav');
const menu = $<HTMLButtonElement>('.menu');
const toTop = $('.top');
const behind = [$('main'), $('footer'), toTop, $('.skip')];
const isOpen = () => header.classList.contains('open');
const setMenu = (open: boolean) => {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  behind.forEach((el) => { el.inert = open; });
};
menu.addEventListener('click', () => setMenu(!isOpen()));
header.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('click', (e) => {
  if (isOpen() && !header.contains(e.target as Node)) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (!isOpen()) return;
  if (e.key === 'Escape') {
    setMenu(false);
    menu.focus();
  }
  if (e.key === 'Tab') {
    const items = [...header.querySelectorAll<HTMLElement>('a, button')].filter((el) => el.getClientRects().length);
    const [from, to] = e.shiftKey ? [items[0], items.at(-1)!] : [items.at(-1)!, items[0]];
    if (document.activeElement === from || !header.contains(document.activeElement)) {
      e.preventDefault();
      to.focus();
    }
  }
});
matchMedia('(min-width: 941px)').addEventListener('change', () => setMenu(false));

// Active section in the header, and the back-to-top button.
const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav nav a[href^="#"]')];
const targets = links.map((a) => document.getElementById(a.hash.slice(1))!);
const update = () => {
  toTop.classList.toggle('show', scrollY > innerHeight);
  if (!links.length) return;
  const atEnd = innerHeight + scrollY >= root.scrollHeight - 4;
  const passed = targets.filter((t) => t.getBoundingClientRect().top <= 140).length;
  const current = atEnd ? targets.length - 1 : passed - 1;
  links.forEach((a, i) => (i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
};
let queued = false;
const queue = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; update(); });
};
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
// Wait for the first paint: measuring earlier makes the browser lay out the page twice.
requestAnimationFrame(() => setTimeout(update));

// Copy email.
const copy = document.querySelector<HTMLButtonElement>('.copy');
const toast = $('.toast');
let timer = 0;
copy?.addEventListener('click', async () => {
  let message = 'Email copied';
  try {
    await navigator.clipboard.writeText(copy.dataset.email!);
  } catch {
    message = 'Your browser blocked copying. Select the address instead.';
  }
  toast.querySelector('span')!.textContent = message;
  toast.classList.add('show');
  clearTimeout(timer);
  timer = window.setTimeout(() => toast.classList.remove('show'), 3000);
});
