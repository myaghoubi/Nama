// موتور فرایند ربات از خود کد برنامه ساخته می‌شود (از 1.129.0): توابع ریشه و هر چه به آن‌ها وابسته‌اند از js/*.js برداشته و درون createEngine(H) گذاشته می‌شوند.
// HOST: نام‌هایی که در سرور معنای دیگری دارند و bot/nama-bot.js می‌دهد. OPTIONAL: نام‌هایی که برنامه با typeof بررسی می‌کند و در سرور نیستند.
// وابستگی تازهٔ موتور به مرورگر (DOM، localStorage و …) ⇒ خطای ساخت؛ یا کد را از آن جدا کنید یا نامش را به HOST بیفزایید و در ربات پیاده کنید.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let acorn; for (const p of ['acorn', '/opt/npm-tools/node_modules/acorn', ...(process.env.NODE_PATH || '').split(':').filter(Boolean).map(x => x + '/acorn')]) { try { acorn = require(p); break; } catch {} }
export const hasAcorn = !!acorn;
const ROOTS = ['startCase', 'procSchedNext', 'procSchedStart', 'prefillOf', 'taskSubmit', 'taskSuspend', 'taskOfferDecline', 'lockTake', 'lockHolder', 'lockInfo', 'timerDue', 'timerCase', 'slaDue', 'slaCase', 'groupResolve', 'parentCheck', 'cmRun', 'cmGet', 'cmAll', 'miCaseVars', 'miVars', 'parseCond', 'evalCond', 'userAtCap', 'caseLog', 'caseDead', 'caseNodeById', 'calcApply', 'calcText', 'varsPut', 'varIsCol'];
const HOST = ['DB', 'Store', 'saveCase', 'getForm', 'recordsOf', 'setRecords', 'actorUser', 'taskNotify', 'setTimeout', 'fa', 'fmtDT', 'svcRun', 'appLog', 'notifyRecord', 'fieldCanRead', 'DEMO_QUIET'];
const OPTIONAL = ['mlOnTask', 'mlRecord'];
const JS = new Set('Proxy Object Array Math Date JSON Number String Boolean Map Set RegExp Error Promise Symbol isNaN isFinite parseInt parseFloat undefined NaN Infinity encodeURIComponent decodeURIComponent arguments Intl'.split(' '));
const isFn = n => /^(FunctionExpression|ArrowFunctionExpression|FunctionDeclaration)$/.test(n.type);
function pat(p, out) { if (!p) return; if (p.type === 'Identifier') out.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(x => pat(x.value || x.argument, out)); else if (p.type === 'ArrayPattern') p.elements.forEach(x => pat(x, out)); else if (p.type === 'AssignmentPattern') pat(p.left, out); else if (p.type === 'RestElement') pat(p.argument, out); }
const kids = n => Object.entries(n).filter(([k]) => k !== 'type').flatMap(([, v]) => Array.isArray(v) ? v : [v]).filter(v => v && typeof v.type === 'string');
function free(node) { // نام‌های آزاد یک اعلان؛ دامنه: تابع، و متغیر catch
  const out = new Set();
  const decls = (n, s) => { if (n.type === 'FunctionDeclaration') { s.add(n.id.name); return; } if (isFn(n)) return; if (n.type === 'VariableDeclaration') n.declarations.forEach(d => pat(d.id, s)); kids(n).forEach(k => decls(k, s)); };
  const walk = (n, sc) => {
    if (isFn(n)) { const s = new Set(); if (n.id) s.add(n.id.name); n.params.forEach(p => pat(p, s)); if (n.body.type === 'BlockStatement') n.body.body.forEach(x => decls(x, s)); const sc2 = [...sc, s]; n.params.forEach(p => walk(p, sc2)); walk(n.body, sc2); return; }
    if (n.type === 'CatchClause') { const s = new Set(); pat(n.param, s); walk(n.body, [...sc, s]); return; }
    if (n.type === 'Identifier') { if (!sc.some(s => s.has(n.name))) out.add(n.name); return; }
    if (n.type === 'MemberExpression') { walk(n.object, sc); if (n.computed) walk(n.property, sc); return; }
    if (n.type === 'Property') { if (n.computed) walk(n.key, sc); walk(n.value, sc); return; }
    if (n.type === 'LabeledStatement') { walk(n.body, sc); return; } if (n.type === 'BreakStatement' || n.type === 'ContinueStatement') return;
    kids(n).forEach(k => walk(k, sc));
  };
  walk(node, []); return out;
}
export function buildEngine() {
  if (!acorn) throw new Error('acorn پیدا نشد (cd tests && npm install)');
  const files = [...readFileSync('index.html', 'utf8').matchAll(/<script src="(js\/[^"]+\.js)"><\/script>/g)].map(m => m[1]), decl = new Map();
  files.forEach((f, k) => { const src = readFileSync(f, 'utf8'); for (const st of acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' }).body) { const s = new Set(); if (st.type === 'FunctionDeclaration') s.add(st.id.name); else if (st.type === 'VariableDeclaration') st.declarations.forEach(d => pat(d.id, s)); s.forEach(n => decl.set(n, { f, k, st, src })); } });
  const take = new Map(), why = new Map(), q = ROOTS.map(r => [r, 'ریشه']), bad = [];
  while (q.length) {
    const [n, by] = q.shift(); if (HOST.includes(n) || OPTIONAL.includes(n) || JS.has(n) || why.has(n)) continue; why.set(n, by);
    const d = decl.get(n); if (!d) { bad.push(`${n} ← ${by}`); continue; }
    if (take.has(d.st)) continue; take.set(d.st, d); free(d.st).forEach(x => q.push([x, n]));
  }
  if (bad.length) throw new Error('موتور فرایند به نامی وابسته شده که در سرور نیست (HOST در tools/botengine.mjs):\n  ' + bad.join('\n  '));
  const L = [...take.values()].sort((a, b) => a.k - b.k || a.st.start - b.st.start); let code = '', cur = '';
  for (const d of L) { if (d.f !== cur) { cur = d.f; code += `// ${cur}\n`; } code += d.src.slice(d.st.start, d.st.end) + '\n'; }
  const types = [...new Set([...decl.get('caseEnter').src.slice(decl.get('caseEnter').st.start, decl.get('caseEnter').st.end).matchAll(/\bn\.type==='(\w+)'/g)].map(m => m[1]))];
  return `/* ── شروع موتور فرایند ──
   ⚠️ خودکار از js/*.js ساخته می‌شود (tools/botengine.mjs)؛ اینجا را ویرایش نکنید: node tools/botbuild.mjs
   createEngine(H): موتور کامل برنامه روی یک کپی حافظه‌ای از پرونده‌ها؛ H جای چیزهای مرورگر را می‌گیرد. ENG_TYPES: گره‌هایی که caseEnter می‌شناسد. */
const ENG_TYPES = new Set(${JSON.stringify(types)});
function createEngine(H) {
const { ${HOST.join(', ')} } = H;
${code}return { ${ROOTS.join(', ')} };
}
/* ── پایان موتور فرایند ── */`;
}
if (process.argv[2] === '--list') { const s = buildEngine(); console.log(s.length, [...s.matchAll(/^(?:async )?(?:function|const|let) ([\w$]+)/gm)].map(m => m[1]).join(' ')); console.log(s.match(/ENG_TYPES = .*/)[0]); }
