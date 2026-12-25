// راهنما و نمونه‌های افزونه (pkg/plugins/**) ⇒ یک فایل pkg/plugins.js. برخی میزبان‌ها (مثل IIS) فایل ‎.md‎ یا ‎.json‎ را با 404 رد می‌کنند؛ فایل js همه‌جا داده می‌شود.
// node tools/plugpack.mjs [--check]
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
const D = 'pkg/plugins', OUT = 'pkg/plugins.js', F = {};
const walk = d => readdirSync(d).sort().forEach(f => { const p = d + '/' + f; statSync(p).isDirectory() ? walk(p) : F[p.slice(D.length + 1)] = readFileSync(p, 'utf8'); }); walk(D);
const s = `/* ساخته‌شده با tools/plugpack.mjs از ${D}؛ دستی ویرایش نکنید */\nwindow.PKG_PLUGINS=${JSON.stringify(F, null, 0).replace(/","/g, '",\n"')};\n`;
if (process.argv.includes('--check')) { if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== s) { console.error(`✗ ${OUT} به‌روز نیست: node tools/plugpack.mjs`); process.exit(1); } console.log(`✓ ${OUT} به‌روز است`); }
else { writeFileSync(OUT, s); console.log(`✓ ${OUT} (${Object.keys(F).length} فایل)`); }
