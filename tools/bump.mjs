#!/usr/bin/env node
// مدیریت نسخه
//   node tools/bump.mjs patch|minor|major|x.y.z "یادداشت ۱" "یادداشت ۲" [--tag] [--notes-file notes.txt]
//   node tools/bump.mjs --check
//   node tools/bump.mjs --manifest    (بازسازی manifest.json بدون تغییر نسخه)
//   node tools/bump.mjs --changelog   (بازسازی changelog.json، changelog.txt و version.json از changelog-all.json)
//
// یادداشت‌ها: هر یادداشت یک بند مفصل از تغییرات نسخه است (چه چیزی عوض شد، چطور کار می‌کند، محدودیت‌ها). با --notes-file هر سطر غیرخالی فایل یک یادداشت است.
// متن درخواست کاربر در تاریخچه ثبت نمی‌شود (از 1.38.0؛ گزینهٔ قدیمی --request نادیده گرفته می‌شود).
//
// فایل‌ها:
//   version.js          ← تنها منبع شمارهٔ نسخه (APP_VERSION / APP_DATE)؛ index.html و sw.js از آن می‌خوانند
//   changelog-all.json  ← منبع کامل تاریخچهٔ تغییرات (منتشر نمی‌شود)
//   changelog.json      ← خروجی خودکار: فقط ۱۰ نسخهٔ آخر (برنامه همین را بارگذاری می‌کند)
//   changelog.txt       ← خروجی خودکار: متن کامل تغییرات همهٔ نسخه‌ها برای دریافت از صفحهٔ «بروزرسانی»
//   version.json        ← خروجی خودکار برای سازگاری با نسخه‌های ≤ 0.4.0؛ فقط نسخهٔ آخر (دستی ویرایش نشود)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = n => path.join(root, n);
const read = n => fs.readFileSync(P(n), 'utf8');
const RE_V = /(APP_VERSION\s*=\s*')(\d+\.\d+\.\d+)(')/;
const RE_D = /(APP_DATE\s*=\s*')([^']*)(')/;

const cur = read('version.js').match(RE_V)?.[2];
const changelog = JSON.parse(read('changelog-all.json')).map(({ request, ...e }) => e);
const CL_RECENT = 10;
const args = process.argv.slice(2);


// manifest.json: فهرست فایل‌های برنامه با هش و اندازه؛ صفحهٔ «بروزرسانی» با آن فایل‌های تغییرکرده را فهرست و فقط همان‌ها را دریافت می‌کند
function buildManifest(version) {
  const assets = [...read('sw.js').match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, ''));
  const precache = assets.filter(a => a && a !== '' && fs.existsSync(P(a)) && fs.statSync(P(a)).isFile() && a !== 'manifest.json');
  const names = [...new Set([...precache, 'sw.js'])].sort();
  const files = {};
  for (const n of names) { const b = fs.readFileSync(P(n)); files[n] = { h: crypto.createHash('sha256').update(b).digest('hex').slice(0, 16), s: b.length }; }
  return { version, files, precache };
}
function writeManifest(version) {
  const m = buildManifest(version);
  const body = '{\n  "version": ' + JSON.stringify(m.version) + ',\n  "precache": ' + JSON.stringify(m.precache) + ',\n  "files": {\n' +
    Object.entries(m.files).map(([k, v]) => '    ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n  }\n}\n';
  fs.writeFileSync(P('manifest.json'), body);
}

const toFa = s => String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
function changelogText() {
  const head = 'تاریخچهٔ کامل تغییرات نسخه‌های برنامه\n' + '='.repeat(40) + '\n\n';
  return head + changelog.map(e => `نسخهٔ ${toFa(e.version)} — ${toFa(e.date || '')}\n` + '-'.repeat(30) + '\n' + (e.notes || []).map(n => '• ' + n).join('\n') + '\n').join('\n');
}
function writeOutputs(version, date) {
  fs.writeFileSync(P('changelog-all.json'), JSON.stringify(changelog, null, 2) + '\n');
  fs.writeFileSync(P('changelog.json'), JSON.stringify(changelog.slice(0, CL_RECENT), null, 2) + '\n');
  fs.writeFileSync(P('changelog.txt'), changelogText());
  fs.writeFileSync(P('version.json'), JSON.stringify({ version, date, changelog: changelog.slice(0, 1) }, null, 2) + '\n');
}

if (args.includes('--check')) {
  const problems = [];
  if (!cur) problems.push('APP_VERSION در version.js پیدا نشد');
  if (changelog[0]?.version !== cur) problems.push(`اولین ورودی changelog-all.json (${changelog[0]?.version}) با version.js (${cur}) فرق دارد`);
  try { const rc = JSON.parse(read('changelog.json')); if (rc.length > CL_RECENT || rc[0]?.version !== cur || rc.some(e => 'request' in e)) problems.push('changelog.json قدیمی است؛ node tools/bump.mjs --changelog'); } catch { problems.push('changelog.json خوانده نشد؛ node tools/bump.mjs --changelog'); }
  if (!fs.existsSync(P('changelog.txt')) || read('changelog.txt') !== changelogText()) problems.push('changelog.txt قدیمی است؛ node tools/bump.mjs --changelog');
  let legacy = {};
  try { legacy = JSON.parse(read('version.json')); } catch { problems.push('version.json خوانده نشد'); }
  if (legacy.version !== cur) problems.push(`version.json (${legacy.version}) با version.js (${cur}) فرق دارد`);
  for (const f of ['index.html', 'sw.js']) {
    if (/APP_VERSION\s*=\s*'\d/.test(read(f)) || /const VERSION\s*=/.test(read(f))) problems.push(`${f} نباید شمارهٔ نسخه را مستقیم داشته باشد`);
  }
  try {
    const mj = JSON.parse(read('manifest.json')), cm = buildManifest(cur);
    if (mj.version !== cur) problems.push(`manifest.json (${mj.version}) با version.js (${cur}) فرق دارد`);
    for (const [k, v] of Object.entries(cm.files)) if (!mj.files[k] || mj.files[k].h !== v.h) problems.push(`manifest.json برای ${k} قدیمی است؛ node tools/bump.mjs --manifest`);
  } catch { problems.push('manifest.json خوانده نشد؛ node tools/bump.mjs --manifest'); }
  if (!/src="version\.js"/.test(read('index.html'))) problems.push('index.html باید version.js را بارگذاری کند');
  if (!/importScripts\('version\.js'\)/.test(read('sw.js'))) problems.push('sw.js باید version.js را importScripts کند');
  if (problems.length) { problems.forEach(p => console.error('✗ ' + p)); process.exit(1); }
  console.log('✓ همه‌چیز روی نسخهٔ', cur);
  process.exit(0);
}

if (args.includes('--changelog')) { writeOutputs(cur, read('version.js').match(RE_D)?.[2] || ''); console.log('✓ changelog.json، changelog.txt و version.json بازسازی شد'); process.exit(0); }
if (args.includes('--manifest')) { writeManifest(cur); console.log('✓ manifest.json بازسازی شد'); process.exit(0); }

const tag = args.includes('--tag');
let rest = args.filter(a => a !== '--tag');
const ri = rest.indexOf('--request'); if (ri !== -1) rest.splice(ri, 2); // متن درخواست دیگر ثبت نمی‌شود
const ni = rest.indexOf('--notes-file'); let fileNotes = [];
if (ni !== -1) { fileNotes = fs.readFileSync(rest[ni + 1], 'utf8').split('\n').map(x => x.trim()).filter(Boolean); rest.splice(ni, 2); }
const [kind, ...argNotes] = rest;
const notes = [...argNotes.filter(x => x.trim()), ...fileNotes];
if (!kind) { console.error('استفاده: node tools/bump.mjs patch|minor|major|x.y.z "یادداشت" … [--tag] [--notes-file notes.txt]'); process.exit(1); }
if (!notes.length) { console.error('حداقل یک یادداشت تغییرات لازم است.'); process.exit(1); }

const c = cur.split('.').map(Number);
let next;
if (/^\d+\.\d+\.\d+$/.test(kind)) next = kind;
else if (kind === 'major') next = `${c[0] + 1}.00.0`;
else if (kind === 'minor') next = `${c[0]}.${String(c[1] + 1).padStart(2, '0')}.0`; // از 1.00.0 بخش میانی دورقمی است (1.01.0)
else if (kind === 'patch') next = `${c[0]}.${cur.split('.')[1]}.${c[2] + 1}`;
else { console.error('نوع نامعتبر:', kind); process.exit(1); }

const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
if (cmp(next, cur) <= 0) { console.error(`نسخهٔ جدید (${next}) باید از نسخهٔ فعلی (${cur}) بزرگ‌تر باشد.`); process.exit(1); }

const p = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' })
  .formatToParts(new Date()).reduce((a, x) => (a[x.type] = x.value, a), {});
const date = `${p.year}/${p.month}/${p.day}`;

fs.writeFileSync(P('version.js'), read('version.js').replace(RE_V, `$1${next}$3`).replace(RE_D, `$1${date}$3`));
changelog.unshift({ version: next, date, notes });
writeOutputs(next, date);
writeManifest(next);

console.log(`✓ نسخه ${cur} → ${next} (${date})`);
if (tag) { execSync(`git tag -a v${next} -m "v${next}"`, { cwd: root, stdio: 'inherit' }); console.log('✓ تگ v' + next + ' ساخته شد'); }
