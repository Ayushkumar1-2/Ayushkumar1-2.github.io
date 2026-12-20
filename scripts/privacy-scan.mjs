// Looks for personal data and secrets in the source, the built site and the git history.
// Extra private terms can be listed, one per line, in _private/denylist.txt (never committed).
// Run with: npm run scan
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const { links } = JSON.parse(readFileSync('src/data/profile.json', 'utf8'));
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const attempt = (fn) => { try { return fn(); } catch { return null; } };

const rules = [
  ['phone number', /(?<![\w.-])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\w-])/g],
  ['postal code', /\b(?:110|12[0-5]|201)\d{3}\b(?=[\s,."<]|$)/g],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ['access token', /\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35}|xox[abpr]-[\w-]{10,})/g],
  ['assigned secret', /\b(?:password|passwd|secret|api[_-]?key|token)\b\s*[:=]\s*['"][^'"\s]{8,}['"]/gi],
  ['email address', /[\w.+-]+@(?:gmail|yahoo|outlook|hotmail)\.\w+/gi],
];
const denylist = '_private/denylist.txt';
if (existsSync(denylist)) {
  for (const line of readFileSync(denylist, 'utf8').split(/\r?\n/).filter(Boolean)) {
    const exact = line.startsWith('=');
    const term = (exact ? line.slice(1) : line).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rules.push(['private term', new RegExp(exact ? `\\b${term}\\b` : term, exact ? 'g' : 'gi')]);
  }
}

const findings = [];
const scan = (name, text) => {
  for (const [rule, pattern] of rules) for (const [match] of text.matchAll(pattern)) {
    if (match !== links.email) findings.push(`${rule} in ${name}: ${match.slice(0, 4)}...`);
  }
};
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const path = join(dir, f);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

const tracked = attempt(() => run('git', ['ls-files', '--cached', '--others', '--exclude-standard']).split('\n').filter(Boolean));
if (!tracked) throw new Error('Run this inside the git repository.');
const files = [...new Set([...tracked.filter((f) => existsSync(f)), ...(existsSync('dist') ? walk('dist') : [])])];
let pdfs = 0;
for (const file of files) {
  scan('a file name', file);
  if (/\.(png|avif|webp|woff2)$/.test(file) || file === 'package-lock.json') continue;
  if (file.endsWith('.pdf')) {
    const text = attempt(() => run('pdftotext', [file, '-']));
    if (text) { scan(file, text); pdfs++; }
    else findings.push(`could not read ${file} (is pdftotext installed?)`);
    continue;
  }
  scan(file, readFileSync(file, 'utf8'));
}

const leaked = tracked.filter((f) => /^_private\/|\.env/.test(f));
leaked.forEach((f) => findings.push(`private file is tracked: ${f}`));
const history = attempt(() => run('git', ['log', '--all', '-p', '--no-color', '--format=commit %H%n%an <%ae>%n%cn <%ce>%n%B', '--', '.', ':!package-lock.json']));
// Drop the +/- diff marker, or it becomes part of the address or number that follows it.
if (history) scan('git history', history.replace(/^[+-]/gm, ''));
const old = attempt(() => run('git', ['log', '--all', '--name-only', '--format=', '--', '_private'])) ?? '';
if (old.trim()) findings.push('_private/ appears in git history');

console.log(`Scanned ${files.length} files, ${pdfs} PDFs and ${history ? 'the full git history' : 'no git history (no commits yet)'} with ${rules.length} rules.`);
if (findings.length) {
  console.error([...new Set(findings)].join('\n'));
  process.exit(1);
}
console.log('No personal data, secrets or private terms found.');
