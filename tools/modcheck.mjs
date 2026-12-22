// بررسی ترتیب ماژول‌های js/ (اسکریپت‌های کلاسیک با دامنهٔ سراسری مشترک):
// کدی که هنگام بارگذاری یک ماژول اجرا می‌شود (سطح بالا، IIFE و توابعی که همان موقع صدا زده می‌شوند) نباید به نامی نیاز داشته باشد
// که در ماژول بعدی تعریف شده است. نام‌های سطح بالا در همهٔ ماژول‌ها باید یکتا باشند.
// استفاده: node tools/modcheck.mjs  (خروج با کد ۱ در صورت خطا)؛ از آزمون syntax.js هم صدا زده می‌شود.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let acorn; for (const p of ['acorn', '/opt/npm-tools/node_modules/acorn']) { try { acorn = require(p); break; } catch {} }
export function modOrder(root = '.') {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return [...html.matchAll(/<script src="(js\/[^"]+\.js)"><\/script>/g)].map(m => m[1]);
}
export function modCheck(root = '.') {
  if (!acorn) return { errors: [], skipped: 'acorn پیدا نشد' };
  const files = modOrder(root), errors = [], decl = new Map(), fnBody = new Map();
  const mods = files.map((f, k) => {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    let ast; try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' }); } catch (e) { errors.push(`${f}: ${e.message}`); return null; }
    for (const st of ast.body) {
      const add = (n, kind) => { if (decl.has(n) && decl.get(n).k !== k) errors.push(`نام سراسری تکراری «${n}» در ${files[decl.get(n).k]} و ${f}`); decl.set(n, { k, kind, pos: st.start }); };
      if (st.type === 'FunctionDeclaration') { add(st.id.name, 'fn'); fnBody.set(st.id.name, st); }
      else if (st.type === 'ClassDeclaration') add(st.id.name, 'let');
      else if (st.type === 'VariableDeclaration') for (const d of st.declarations) { const ids = []; pat(d.id, ids); ids.forEach(n => add(n, st.kind === 'var' ? 'var' : 'let')); if (d.init && /Function/.test(d.init.type)) ids.forEach(n => fnBody.set(n, d.init)); }
    }
    return { f, k, ast };
  });
  function pat(p, out) { if (!p) return; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(x => pat(x.value || x.argument, out)); else if (p.type === 'ArrayPattern') p.elements.forEach(x => pat(x, out)); else if (p.type === 'RestElement') pat(p.argument, out); else if (p.type === 'AssignmentPattern') pat(p.left, out); }
  const isFn = n => n && /^(FunctionExpression|ArrowFunctionExpression|FunctionDeclaration)$/.test(n.type);
  // شناسه‌هایی که هنگام اجرای node بی‌درنگ ارزیابی می‌شوند (بدنهٔ توابع تعریف‌شده و صدا زده‌نشده کنار گذاشته می‌شود)
  function eager(node, out, calls) {
    if (!node || typeof node.type !== 'string') return;
    if (isFn(node)) return;
    if (node.type === 'Identifier') { out.push(node); return; }
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      if (isFn(node.callee)) { eagerBody(node.callee, out, calls); node.arguments.forEach(a => eager(a, out, calls)); return; }
      if (node.callee.type === 'Identifier') calls.push(node.callee);
    }
    for (const key of Object.keys(node)) {
      if (key === 'type' || key === 'start' || key === 'end') continue;
      const v = node[key];
      if (node.type === 'MemberExpression' && key === 'property' && !node.computed) continue;
      if ((node.type === 'Property' || node.type === 'MethodDefinition' || node.type === 'PropertyDefinition') && key === 'key' && !node.computed) continue;
      if (Array.isArray(v)) v.forEach(x => x && eager(x, out, calls)); else if (v && typeof v.type === 'string') eager(v, out, calls);
    }
  }
  function eagerBody(fn, out, calls) { const b = fn.body; if (b.type === 'BlockStatement') b.body.forEach(s => eager(s, out, calls)); else eager(b, out, calls); }
  for (const m of mods) {
    if (!m) continue;
    const seen = new Set();
    const check = (ids, where) => ids.forEach(id => { const d = decl.get(id.name); if (d && d.k > m.k) errors.push(`${m.f}: هنگام بارگذاری به «${id.name}» از ${files[d.k]} (ماژول بعدی) نیاز است${where ? ' — از راه ' + where : ''}`); });
    for (const st of m.ast.body) {
      if (st.type === 'FunctionDeclaration') continue;
      const out = [], calls = []; eager(st, out, calls); check(out, '');
      const q = calls.map(c => [c.name, c.name]);
      while (q.length) {
        const [name, via] = q.shift(); if (seen.has(name)) continue; seen.add(name);
        const fn = fnBody.get(name); if (!fn) continue;
        const o2 = [], c2 = []; eagerBody(fn, o2, c2); check(o2, via); c2.forEach(c => q.push([c.name, via + ' ← ' + c.name]));
      }
    }
  }
  return { errors, files };
}
if (process.argv[1] && process.argv[1].endsWith('modcheck.mjs')) {
  const r = modCheck(process.argv[2] || '.');
  if (r.skipped) { console.log('⚠ ' + r.skipped); process.exit(0); }
  r.errors.forEach(e => console.error('✗ ' + e));
  if (r.errors.length) process.exit(1);
  console.log(`✓ ${r.files.length} ماژول؛ ترتیب بارگذاری و نام‌های سراسری درست است`);
}
