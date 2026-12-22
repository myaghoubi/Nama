// فهرست سناریوهای آماده برای صفحهٔ «آزمون برنامه» (testlab/manifest.json) از tests/e2e/*.js
// عنوان = خط نخست توضیح هر فایل؛ node=true برای آزمون‌هایی که به ابزارهای Node (child_process، vm، sqlite، RSA) نیاز دارند و در مرورگر اجرا نمی‌شوند.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
// عنوان آزمون‌هایی که خط توضیح ندارند
const TITLES = { 'cjstest.js': 'نمودارهای گزارش با Chart.js: پراکندگی، راهنمای نقطه‌ها', 'fdtest2.js': 'طراح فرم: پاک‌سازی ارجاع‌های ناموجود، تغییر اندازهٔ ردیف، پنل‌ها و کشیدن فیلد',
  'gtest.js': 'ورود با حساب Google (حساب سرویس و تأیید توکن)', 'hometest.js': 'پیشخوان: کارت‌های شاخص، نمودار هر سامانه و نمودار دایره‌ای', 'navgrp.js': 'گروه‌های منوی اصلی: باز و بسته شدن و دسترسی صفحه‌کلید',
  'pvtest.js': 'نسخه‌های فرایند: نسخهٔ فعال، پیش‌نویس و ویرایش بدون تغییر نسخهٔ فعال', 'rbtypes.js': 'سازندهٔ گزارش: نوع نمودار، تنظیمات و پیش‌نمایش', 'resettest.js': 'بازنشانی همگام‌سازی میان چند دستگاه',
  'rmdrop.js': 'پایگاه‌دادهٔ سازمان: حذف جدول فرم‌ها', 'skintest2.js': 'پوسته‌ها: ساخت بسته، نصب و پاک‌سازی CSS', 'smoke.js': 'بارگذاری برنامه و اجرای بدون خطا',
  'synctest.js': 'همگام‌سازی با سرور: ارسال، دریافت و هم‌پوشانی زمانی', 'syspkgtest.js': 'بسته‌بندی سامانه‌ها: کارت بسته، فایل zip و حذف گذرواژه‌ها', 'udel.js': 'حذف کاربران: کار باز، حذف خود و حذف جمعی',
  'usync.js': 'همگام‌سازی کاربران و گذرواژه‌ها با سرور' };
export function testlabManifest(dir = 'tests/e2e', outDir = 'testlab', pubDir = 'tests/e2e/') {
  const files = readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'testlab.js' && !f.startsWith('_')).sort().map(f => {
    const src = readFileSync(`${dir}/${f}`, 'utf8'), cm = src.split('\n').slice(0, 4).find(l => /^\s*\/\/\s*\S/.test(l)), first = cm ? cm.replace(/^\s*\/\/\s*/, '').trim() : '';
    const node = /require\('(child_process|vm|node:sqlite|\.\.\/support\/[^']+)'\)|\/\/ @node-only|generateKeyPairSync|crypto\.sign\(/.test(src);
    return { f, t: first.length > 3 && first.length < 400 ? first : (TITLES[f] || f), ...(node ? { node: true } : {}) };
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/manifest.json`, JSON.stringify({ dir: pubDir, files }, null, 1) + '\n');
  return files.length;
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(`✓ testlab/manifest.json (${testlabManifest()} سناریو)`);
