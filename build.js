/* Builds reports/reports.json from the PDF files in the reports folder.
   Cloudflare Pages runs this automatically (build command: node build.js).
   File names must start with the date:  2026-12-09.pdf
   or with a title after the date:        2026-12-09 Banks lift Nifty as crude cools.pdf
   Type comes from the weekday: Mon–Fri daily, Saturday weekly wrap, Sunday week that was. */
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, 'reports');
const out = path.join(dir, 'reports.json');

let old = [];
try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) {}
const prev = new Map((Array.isArray(old) ? old : []).map(r => [r.date, r]));

const DEFAULT = {daily: 'Daily report', weekly: 'Weekly wrap', sunday: 'The week that was'};
const list = [];
const seen = new Set();
for (const f of fs.readdirSync(dir).sort()) {
  const m = f.match(/^(\d{4}-\d{2}-\d{2})(.*)\.(pdf|md)$/i);
  if (!m || seen.has(m[1])) continue;
  seen.add(m[1]);
  const [y, mo, d] = m[1].split('-').map(Number);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const type = dow === 6 ? 'weekly' : dow === 0 ? 'sunday' : 'daily';
  const named = m[2].replace(/^[\s_\-–]+/, '').replace(/[_]+/g, ' ').trim();
  const p = prev.get(m[1]) || {};
  list.push({
    date: m[1],
    type: p.type || type,
    title: named || (p.title && p.file === f ? p.title : DEFAULT[p.type || type]),
    summary: p.summary || '',
    file: f
  });
}
list.sort((a, b) => b.date.localeCompare(a.date));
fs.writeFileSync(out, JSON.stringify(list, null, 1) + '\n');
console.log(`reports.json: ${list.length} reports`);
