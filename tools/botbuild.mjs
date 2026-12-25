// بخش‌های مشترک دروازه را داخل فایل‌های مستقل (بدون import) می‌گذارد: gateway/hub.mjs و sqlguard.mjs ⇒ bot/nama-bot.js و worker-sql/worker.js؛ موتور فرایند (botengine.mjs) از js/*.js ⇒ bot/nama-bot.js.
// هش توابع سمت سرور (ORG_FN_SQL در js/15-sync.js) را هم به SQL_FN_OK می‌افزاید؛ هش‌های پیشین می‌مانند تا نسخه‌های قدیمی برنامه کار کنند.
// node tools/botbuild.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildEngine, hasAcorn } from './botengine.mjs';
const F = {}, get = f => (F[f] ??= { old: readFileSync(f, 'utf8'), get now() { return this.v ?? this.old; }, set now(x) { this.v = x; } });
const app = readFileSync('js/15-sync.js', 'utf8').match(/const ORG_FN_SQL=(\[[\s\S]*?`\]);/); if (!app) throw new Error('ORG_FN_SQL پیدا نشد');
const G = get('gateway/sqlguard.mjs'), have = new Function('return ' + G.now.match(/const SQL_FN_OK = (\[[^\]]*\]);/)[1])();
const want = new Function('return ' + app[1])().map(s => createHash('sha256').update(s.trim()).digest('hex')).filter(h => !have.includes(h));
if (want.length) G.now = G.now.replace(/const SQL_FN_OK = \[[^\]]*\];/, 'const SQL_FN_OK = [\n' + [...have, ...want].map(h => `  '${h}'`).join(',\n') + '\n];');
for (const [from, nm, to] of [['gateway/hub.mjs', 'هماهنگ‌کننده', 'bot/nama-bot.js'], ['gateway/hub.mjs', 'شناسهٔ نمونه', 'bot/nama-bot.js'], ['gateway/sqlguard.mjs', 'نگهبان SQL', 'bot/nama-bot.js'], ['gateway/sqlguard.mjs', 'نگهبان SQL', 'worker-sql/worker.js']]) {
  const a = `/* ── شروع ${nm} ──`, z = `/* ── پایان ${nm} ── */`, cut = (s, f) => { const i = s.indexOf(a), j = s.indexOf(z); if (i < 0 || j < i) throw new Error(f + ': نشانهٔ «' + nm + '» پیدا نشد'); return [i, j + z.length]; };
  const src = get(from).now, T = get(to), [i, j] = cut(src, from), [k, l] = cut(T.now, to); T.now = T.now.slice(0, k) + src.slice(i, j) + T.now.slice(l);
}
if (hasAcorn) { const T = get('bot/nama-bot.js'), a = '/* ── شروع موتور فرایند ──', z = '/* ── پایان موتور فرایند ── */', i = T.now.indexOf(a), j = T.now.indexOf(z); if (i < 0 || j < i) throw new Error('نشانهٔ موتور فرایند پیدا نشد'); T.now = T.now.slice(0, i) + buildEngine() + T.now.slice(j + z.length); }
else if (process.argv.includes('--check')) console.log('SKIP موتور فرایند: acorn پیدا نشد'); else throw new Error('acorn لازم است: cd tests && npm install');
const ch = Object.entries(F).filter(([, x]) => x.now !== x.old).map(([f]) => f);
if (process.argv.includes('--check')) { if (ch.length) { console.error('✗ به‌روز نیست: ' + ch.join('، ') + '؛ node tools/botbuild.mjs را اجرا کنید'); process.exit(1); } console.log('✓ بخش‌های مشترک برنامه، دروازه، ربات و Worker یکی است'); }
else { ch.forEach(f => writeFileSync(f, F[f].now)); console.log('✓ ' + (ch.join('، ') || 'تغییری لازم نبود')); }
