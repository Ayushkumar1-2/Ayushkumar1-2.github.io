// Generates the public resume PDF, the social preview image and the touch icon from profile.json.
// Run with: npm run assets
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = new URL('..', import.meta.url);
const read = (f) => readFileSync(new URL(f, root));
const out = (f) => fileURLToPath(new URL(`public/${f}`, root));
const p = JSON.parse(read('src/data/profile.json'));
const site = 'https://ayushkumar1-2.github.io';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const bare = (u) => u.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
const font = (name, file, extra) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${read(`public/fonts/${file}`).toString('base64')}) format('woff2');${extra}}`;
const fonts = font('Archivo', 'archivo.woff2', 'font-weight:400 800;font-stretch:100% 118%') + font('Mono', 'jetbrains-mono.woff2', 'font-weight:500 600');
const reset = '*{box-sizing:border-box;margin:0;padding:0}ul{list-style:none}a{color:inherit;text-decoration:none}';
const link = (u, t = bare(u)) => `<a href="${u}">${esc(t)}</a>`;

const projects = p.projects.filter((x) => x.slug !== 'this-site-is-tested');
const resume = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Ayush Kumar, QA Engineer: resume</title><style>${fonts}${reset}
body{font:400 9.1pt/1.38 Archivo;color:#0b1b2b;word-spacing:.04em}
h1{font-size:23pt;line-height:1;font-weight:800;font-stretch:112%;letter-spacing:-.02em}
.role{font-size:11.5pt;font-weight:600;color:#0a7547;margin:5pt 0 4pt}.contact{color:#34465a}.contact span+span::before{content:" | ";color:#8a98a5}
h2{font-size:11.5pt;font-weight:750;font-stretch:108%;margin:8.5pt 0 4pt;padding-bottom:2pt;border-bottom:1.4pt solid #37c983;break-after:avoid}
h3{font-size:10.4pt;font-weight:680;line-height:1.3}.entry{break-inside:avoid}.entry+.entry{margin-top:5pt}.head{display:flex;justify-content:space-between;gap:12pt}.when,.sub{color:#48586a}.when{white-space:nowrap}
.b li{padding-left:10pt;position:relative;margin-top:1.8pt}.b li::before{content:"";position:absolute;left:1pt;top:4.4pt;width:3.4pt;height:3.4pt;background:#37c983}.line{display:flex;justify-content:space-between;gap:12pt}.skills li{margin-top:2pt}b{font-weight:680}
</style></head><body>
<h1>${esc(p.name)}</h1><p class="role">${esc(p.role)}, ${esc(p.location)}</p>
<p class="contact"><span>${link(`mailto:${p.links.email}`, p.links.email)}</span><span>${link(p.links.linkedin)}</span><span>${link(p.links.github)}</span><span>${link(site)}</span></p>
<h2>Summary</h2><p>${p.summary.map(esc).join(' ')}</p>
<h2>Experience</h2>${p.experience.map((j) => `<div class="entry"><div class="head"><h3>${esc(j.title)}</h3><span class="when">${esc(j.start)} – ${esc(j.end)}</span></div><p class="sub">${esc(j.company)}, ${esc(j.location)}</p><ul class="b">${j.bullets.map((b) => `<li>${esc(b).replace(/\d+–\d+ \w+/g, '<span style="white-space:nowrap">$&</span>')}</li>`).join('')}</ul></div>`).join('')}
<h2>Projects</h2>${projects.map((x) => `<div class="entry"><div class="head"><h3>${esc(x.title)}</h3><span class="when">${x.links?.repo ? link(x.links.repo) : esc(x.kind)}</span></div><p>${esc(x.outcome)}</p><ul class="b">${x.approach.slice(0, 2).map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>`).join('')}
<h2>Skills</h2><ul class="skills">${p.skills.map((g) => `<li><b>${esc(g.group)}:</b> ${g.items.map(esc).join(', ')}</li>`).join('')}</ul>
<h2>Education and certifications</h2>${p.education.map((e) => `<div class="line"><span><b>${esc(e.degree)}</b>, ${esc(e.school)}</span><span class="when">${e.start} – ${e.end}${e.status ? ` (${e.status.toLowerCase()})` : ''}</span></div>`).join('')}${p.certifications.map((c) => `<div class="line"><span>${link(c.url, c.name)}, ${esc(c.issuer)}</span><span class="when">${esc(c.date)}</span></div>`).join('')}
</body></html>`;

const tick = '<svg viewBox="0 0 16 16" width="20"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const og = `<!doctype html><style>${fonts}${reset}
body{width:1200px;height:630px;background:#37c983;color:#0b1b2b;font-family:Archivo;display:grid;grid-template-columns:490px 1fr;gap:44px;align-items:center;padding:0 60px}
h1{font-size:118px;line-height:.92;font-weight:800;font-stretch:118%;letter-spacing:-.035em}p{font-size:32px;line-height:1.3;font-weight:540;margin-top:30px}
.map{background:#0b1b2b;border-radius:14px;padding:24px;display:grid;gap:9px}.r{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
.t{background:#37c983;color:#06251a;border-radius:6px;height:74px;padding:9px 10px;font:500 15.5px/1.2 Mono;letter-spacing:-.04em;display:flex;flex-direction:column;justify-content:space-between}.t svg{align-self:flex-end}
.s{color:#37c983;font:600 21px Mono;display:flex;gap:10px;align-items:center;margin-top:8px}</style>
<div><h1>${p.name.replace(' ', '<br>')}</h1><p>${esc(p.role)} for SaaS, mobile and AI features</p></div>
<div class="map">${p.coverage.map((r) => `<div class="r">${r.checks.map((c) => `<div class="t">${esc(c)}${tick}</div>`).join('')}</div>`).join('')}<div class="s">${tick}all checks passed</div></div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const load = async (html) => {
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
};

await load(resume);
await page.pdf({ path: out('Ayush-Kumar-Resume.pdf'), format: 'A4', tagged: true, printBackground: true, margin: { top: '10mm', bottom: '9mm', left: '15mm', right: '15mm' } });
await load(og);
await page.screenshot({ path: out('og.png') });
await page.setViewportSize({ width: 180, height: 180 });
await load(`<style>body{margin:0}svg{display:block;width:180px;height:180px}</style>${read('public/favicon.svg')}`);
await page.screenshot({ path: out('apple-touch-icon.png') });
await browser.close();
console.log('Wrote Ayush-Kumar-Resume.pdf, og.png and apple-touch-icon.png');
