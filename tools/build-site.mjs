// ساخت پوشهٔ dist برای استقرار روی Cloudflare Pages (یا هر میزبان فایل ایستا).
// فقط فایل‌های لازم برای برنامه کپی می‌شوند؛ gateway، worker، supabase، tools و … منتشر نمی‌شوند.
import { cpSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { testlabManifest } from './testlab-manifest.mjs';
const OUT = 'dist';
const FILES = ['index.html', 'sw.js', 'version.js', 'version.json', 'changelog.json', 'changelog.txt', 'icons.js', 'icon-192.png', 'icon-512.png', 'manifest.json', 'manifest.webmanifest'];
const DIRS = ['fonts', 'pkg', 'vendor', 'i18n', 'js', 'css', 'testlab'];
testlabManifest(); // فهرست سورس (tests/e2e)
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const f of FILES) if (existsSync(f)) cpSync(f, `${OUT}/${f}`);
for (const d of DIRS) if (existsSync(d)) cpSync(d, `${OUT}/${d}`, { recursive: true });
// آزمون برنامه: سناریوهای آماده کنار موتور (testlab/e2e) با فهرست مخصوص نسخهٔ منتشرشده
cpSync('tests/e2e', `${OUT}/testlab/e2e`, { recursive: true, filter: s => !/\/(testlab|_[^/]*)\.js$/.test(s) });
testlabManifest('tests/e2e', `${OUT}/testlab`, 'testlab/e2e/');
// سرویس‌ورکر و فایل نسخه نباید کش شوند تا بروزرسانی برنامه فوراً دیده شود
writeFileSync(`${OUT}/_headers`, `/sw.js
  Cache-Control: no-cache
/version.js
  Cache-Control: no-cache
/version.json
  Cache-Control: no-cache
/changelog.json
  Cache-Control: no-cache
/changelog.txt
  Cache-Control: no-cache
  Content-Type: text/plain; charset=utf-8
/index.html
  Cache-Control: no-cache
/manifest.webmanifest
  Content-Type: application/manifest+json
/*
  X-Content-Type-Options: nosniff
`);
console.log('✓ dist آماده شد');
