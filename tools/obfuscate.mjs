// ساخت نسخهٔ مبهم‌شدهٔ برنامه در پوشهٔ dist-nama برای انتشار در مخزن Nama — «بالاترین سطح مبهم‌سازی».
// استفاده: node tools/obfuscate.mjs   (esbuild و javascript-obfuscator: از node_modules یا مسیر ESBUILD_DIR/JO_DIR)
// سطح مبهم‌سازی: javascript-obfuscator با سنگین‌ترین تنظیمات روی همهٔ فایل‌های js/ برنامه (آرایهٔ رشتهٔ RC4،
// مسطح‌سازی جریان کنترل، تزریق کد مرده، بسته‌بندی‌های زنجیره‌ای آرایهٔ رشته، دگرگونی کلیدهای شیء، عددها به عبارت)،
// سپس یک فشرده‌سازی نهایی با esbuild. کتابخانه‌های vendor مبهم نمی‌شوند.
// نکتهٔ مهم: دو گزینه عمداً خاموش می‌مانند چون این برنامه را می‌شکنند:
//   • renameGlobals=false  → نام‌های سراسری (top-level) بین فایل‌های js/*.js و pkg/*.js و سرویس‌ورکر مشترک‌اند و نباید عوض شوند.
//   • selfDefending=false  → در مرورگر حلقهٔ بی‌پایان/قفل می‌سازد. debugProtection هم به همین دلیل خاموش است.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync, statSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
let esbuild;
for (const p of ['esbuild', process.env.ESBUILD_DIR || '/opt/npm-tools/node_modules/esbuild']) { try { esbuild = require(p); break; } catch {} }
if (!esbuild) { console.error('esbuild پیدا نشد (npm i esbuild)'); process.exit(1); }
let JO;
for (const p of ['javascript-obfuscator', process.env.JO_DIR || '/opt/npm-tools/node_modules/javascript-obfuscator']) { try { JO = require(p); break; } catch {} }
if (!JO) { console.error('javascript-obfuscator پیدا نشد (npm i javascript-obfuscator) — برای بالاترین سطح مبهم‌سازی لازم است'); process.exit(1); }

// نگهبان یکپارچگی (js/26-guard.js): فهرست هش فایل‌های حساس در js/ig.js
// GSALT باید دقیقاً با مقدار همین نام در js/26-guard.js یکسان بماند.
const GSALT = 'fb-ig-salt:3f9a1c7e5b2d8046';
const IG_FILES = ['js/03-shell.js', 'js/19-orgs.js', 'js/25-license.js', 'js/26-guard.js'];

// سنگین‌ترین تنظیمات مبهم‌سازی که با این برنامه سازگار است (renameGlobals و selfDefending عمداً خاموش — بالا توضیح داده شد).
const JO_OPTS = {
  compact: true,
  target: 'browser',
  renameGlobals: false,
  identifierNamesGenerator: 'hexadecimal',
  // آرایهٔ رشته با رمز RC4 + چرخش/درهم‌ریزی/جابه‌جایی ایندکس + بسته‌بندی‌های تابعی زنجیره‌ای:
  // همهٔ رشته‌های متنی کد رمز می‌شوند و دسترسی به آن‌ها از پشت زنجیره‌ای از توابع می‌گذرد.
  stringArray: true,
  stringArrayEncoding: ['rc4'],
  stringArrayThreshold: 1,
  stringArrayIndexShift: true,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 2,
  stringArrayWrappersChainedCalls: true,
  stringArrayWrappersParametersMaxCount: 4,
  stringArrayWrappersType: 'function',
  // stringArrayCallsTransform و splitStrings عمداً خاموش‌اند: حجم خروجی را چند برابر می‌کنند
  // بی‌آنکه حفاظت معناداری بیفزایند (رشته‌ها همچنان با RC4 رمز و از پشت بسته‌بندی‌ها خوانده می‌شوند).
  stringArrayCallsTransform: false,
  splitStrings: false,
  // مسطح‌سازی کامل جریان کنترل (منطق برنامه را به ماشین حالت تبدیل می‌کند)
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 1,
  // تزریق کد مرده خاموش است: حجم خروجی را چند برابر می‌کند بی‌آنکه حفاظت معناداری اضافه کند (بارگذاری PWA را بسیار سنگین می‌کند)
  deadCodeInjection: false,
  numbersToExpressions: true,
  transformObjectKeys: true,
  simplify: true,
  // عمداً خاموش (می‌شکنند):
  selfDefending: false,
  debugProtection: false,
  disableConsoleOutput: false,
  unicodeEscapeSequence: false
};

const sha = buf => createHash('sha256').update(buf).digest('hex');
execFileSync('node', ['tools/build-site.mjs'], { stdio: 'inherit' });
const IN = 'dist', OUT = 'dist-nama';
rmSync(OUT, { recursive: true, force: true });
cpSync(IN, OUT, { recursive: true });
const minify = s => esbuild.transformSync(s, { minify: true, legalComments: 'none', target: 'es2020', charset: 'utf8' }).code;
const obf = s => JO.obfuscate(s, JO_OPTS).getObfuscatedCode();
// بالاترین سطح: مبهم‌سازی سنگین با javascript-obfuscator → فشرده‌سازی نهایی برای جمع‌وجور کردن
const js = s => minify(obf(s));
const css = s => esbuild.transformSync(s, { loader: 'css', minify: true, legalComments: 'none', charset: 'utf8' }).code;
let delta = 0;
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? (f === 'vendor' ? [] : walk(p)) : [p]; });
for (const f of walk(OUT)) {
  const src = readFileSync(f, 'utf8');
  let out = src;
  if (f.endsWith('version.js')) continue; // به‌روزرسانی‌یاب برنامه این فایل را با regex می‌خواند (APP_VERSION='x.y.z')؛ نباید مبهم شود
  if (/[\\/]testlab[\\/](e2e[\\/]|manifest)/.test(f)) continue; // سناریوهای آزمون: توابع page.evaluate به‌صورت متن در قاب آزمون اجرا می‌شوند؛ مبهم‌سازی رشته‌ها آن‌ها را می‌شکند
  if (f.endsWith('ig.js')) continue; // فهرست یکپارچگی پس از ساخت همهٔ فایل‌ها نوشته می‌شود
  if (f.endsWith('.js')) out = js(src); // شامل js/26-guard.js (نگهبان) — با renameGlobals=false قلّاب سراسری self.guardContact حفظ می‌شود
  else if (f.endsWith('.css') && f.includes('/css/')) out = css(src);
  else if (f.endsWith('index.html')) {
    out = src.replace(/<script>([\s\S]*?)<\/script>/g, (_, c) => '<script>' + js(c) + '</script>')
             .replace(/<style>([\s\S]*?)<\/style>/g, (_, c) => '<style>' + css(c) + '</style>');
  } else continue;
  delta += out.length - src.length;
  writeFileSync(f, out);
}
// ---- فهرست یکپارچگی js/ig.js: هش فایل‌های حساس (بعد از ساخت همه) + کلید بازبینی ----
const IG = {};
for (const rel of IG_FILES) { const p = join(OUT, rel); if (existsSync(p)) IG[rel] = sha(readFileSync(p)); }
const sorted = Object.keys(IG).sort().reduce((a, k) => (a[k] = IG[k], a), {});
const canon = JSON.stringify(sorted);
const IGK = createHash('sha256').update(GSALT + canon, 'utf8').digest('hex');
writeFileSync(join(OUT, 'js/ig.js'), `self.__IG=${canon};self.__IGK=${JSON.stringify(IGK)};`);
// ---- پوشهٔ gateway (کد سمت‌سرور) بدون مبهم‌سازی و بی‌کم‌وکاست به dist-nama افزوده می‌شود (به‌جز node_modules) ----
let gatewayAdded = false;
if (existsSync('gateway')) {
  cpSync('gateway', join(OUT, 'gateway'), { recursive: true, filter: s => !/[\\/]node_modules([\\/]|$)/.test(s) });
  gatewayAdded = true;
}
console.log(`✓ dist-nama آماده شد (بالاترین سطح مبهم‌سازی · حجم کد ${delta >= 0 ? '+' : ''}${(delta / 1024).toFixed(0)} KB) · یکپارچگی ${Object.keys(IG).length} فایل${gatewayAdded ? ' · gateway بدون مبهم‌سازی' : ''}`);
