// رمزکردن رشته‌ها (گزینهٔ ۱ مبهم‌سازی): هر رشتهٔ کد با یک شمارهٔ ایندکس در آرایه‌ای رمزشده (XOR+Base64) جایگزین می‌شود
// و با یک تابع رمزگشای کوچک در زمان اجرا بازخوانی می‌شود. فقط روی کد جاوااسکریپت خودمان اجرا می‌شود (نه کتابخانه‌های vendor).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let acorn, walk;
for (const p of ['acorn', '/opt/npm-tools/node_modules/acorn']) { try { acorn = require(p); break; } catch {} }
for (const p of ['acorn-walk', '/opt/npm-tools/node_modules/acorn-walk']) { try { walk = require(p); break; } catch {} }
if (!acorn || !walk) throw new Error('acorn / acorn-walk پیدا نشد');

const KEY_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function randKey(n) { let s = ''; for (let i = 0; i < n; i++) s += KEY_CHARS[Math.floor(Math.random() * KEY_CHARS.length)]; return s; }

export function encodeStrings(src) {
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' }); } catch { return src; }
  // کلیدهای شیء که بدون علامت نقل‌قول نوشته نشده‌اند (رشته‌ای) و باید به‌صورت computed درآیند
  const needsBracket = new Set();
  walk.simple(ast, { Property(n) { if (!n.computed && !n.shorthand && n.key.type === 'Literal' && typeof n.key.value === 'string') needsBracket.add(n.key.start); } });
  const targets = [];
  walk.full(ast, node => {
    if (node.type === 'Literal' && typeof node.value === 'string' && node.regex === undefined && node.value.length) targets.push(node);
  });
  if (!targets.length) return src;
  const key = randKey(12 + Math.floor(Math.random() * 8));
  const keyBytes = Buffer.from(key, 'ascii');
  const pool = [], index = new Map();
  const idOf = s => { if (index.has(s)) return index.get(s); const b = Buffer.from(s, 'utf8'); const x = Buffer.alloc(b.length); for (let i = 0; i < b.length; i++) x[i] = b[i] ^ keyBytes[i % keyBytes.length]; const i2 = pool.length; pool.push(x.toString('base64')); index.set(s, i2); return i2; };
  let out = src;
  // از انتها به ابتدا جایگزین می‌کنیم تا موقعیت‌های قبلی خراب نشود
  targets.sort((a, b) => b.start - a.start);
  const names = { d: '__ox' + randKey(6), f: '__ox' + randKey(6), k: '__ox' + randKey(6) };
  for (const n of targets) {
    const i = idOf(n.value);
    const call = `${names.f}(${i})`;
    let rep = needsBracket.has(n.start) ? `[${call}]` : call;
    // جلوگیری از چسبیدن به کلیدواژه یا شناسهٔ قبلی (مثلاً «case"x":» که فاصله ندارد)
    if (/[\w$]/.test(out.charAt(n.start - 1))) rep = ' ' + rep;
    out = out.slice(0, n.start) + rep + out.slice(n.end);
  }
  const preamble = `var ${names.k}=${JSON.stringify(key)},${names.d}=${JSON.stringify(pool)},${names.f}$c={};function ${names.f}(i){if(${names.f}$c[i]!==undefined)return ${names.f}$c[i];var s=atob(${names.d}[i]),u=new Uint8Array(s.length);for(var j=0;j<s.length;j++)u[j]=s.charCodeAt(j)^${names.k}.charCodeAt(j%${names.k}.length);return ${names.f}$c[i]=new TextDecoder().decode(u);}\n`;
  return preamble + out;
}
