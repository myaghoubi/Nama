// «پایگاه اصلی» روی دروازه (از 1.96.0): جایگزین Supabase روی PostgreSQL ساده، با همان نشانی‌ها و قراردادهایی که برنامه به کار می‌برد:
//   /auth/v1      ورود با ایمیل و رمز، تازه‌سازی توکن، مشخصات و تغییر رمز (JWT با HS256)
//   /rest/v1      فراخوانی تابع‌ها (rpc) و خواندن/درج/ویرایش/حذف جدول‌ها با فیلترهای PostgREST (eq, in, is, gte, order, limit, …)
//   /storage/v1   بارگذاری، دریافت و حذف فایل‌ها (محتوا در جدول storage.objects؛ سیاست‌های RLS همان SQLها)
//   /functions/v1 همتای تابع‌های لبه: fb-hook، fb-conn، bale-relay
// همهٔ دستورها با نقش anon/authenticated و ادعاهای JWT در یک تراکنش اجرا می‌شوند ⇒ RLS و GRANTها مانند Supabase اعمال می‌شوند.
// پیکربندی: MAIN_DB_URL (رشتهٔ اتصال PostgreSQL، کاربر مالک جدول‌ها)، MAIN_ANON_KEY (اختیاری؛ پیش‌فرض از GATEWAY_SECRET ساخته می‌شود)،
//   MAIN_JWT_SECRET (اختیاری؛ همین‌طور)، MAIN_SIGNUP=1 (ثبت‌نام آزاد)، MAIN_INIT=1 (اجرای SQLها هنگام راه‌اندازی)، SQL_DIR.
// خط فرمان: node main.mjs init | keys | user <email> <password> [--super] [--admin]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SQL_ORDER = ['schema', 'security', 'files', 'instances', 'public_links', 'orgs', 'org_items', 'hooks', 'form_tables'];
const ID = /^[A-Za-z_][A-Za-z0-9_]*$/;
const qi = s => { if (!ID.test(s)) throw httpErr(400, 'PGRST100', 'نام نامعتبر: ' + s); return '"' + s + '"'; };
function httpErr(status, code, message, extra = {}) { return Object.assign(new Error(message), { status, pgcode: code, ...extra }); }
const b64u = b => Buffer.from(b).toString('base64url');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

export function mainKeys(env) {
  const base = env.GATEWAY_SECRET || env.MAIN_JWT_SECRET || '';
  const der = l => crypto.createHmac('sha256', base).update(l).digest('base64url');
  return {
    jwt: env.MAIN_JWT_SECRET || (base ? der('main-jwt') : ''),
    anon: env.MAIN_ANON_KEY || (base ? 'fbm_pub_' + der('main-anon').slice(0, 32) : ''),
    service: env.MAIN_SERVICE_KEY || '',
  };
}
export function sqlDir(env) {
  const c = [env.SQL_DIR, path.join(HERE, 'sql'), path.join(HERE, '..', 'supabase')].filter(Boolean);
  return c.find(d => fs.existsSync(path.join(d, 'orgs.sql'))) || null;
}

// ---------- PostgREST: تجزیهٔ پرس‌وجو (بدون پایگاه‌داده؛ در آزمون هم جداگانه بررسی می‌شود) ----------
function splitList(s) { // in.(a,"b,c",d)
  const out = []; let cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '\\' && i + 1 < s.length) { cur += s[++i]; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out;
}
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'LIKE', ilike: 'ILIKE' };
const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
export function parseQuery(sp, startAt = 1) {
  const where = [], params = []; let n = startAt;
  const P = v => { params.push(v); return '$' + (n++); };
  for (const [k, raw] of sp) {
    if (RESERVED.has(k)) continue;
    const col = '_t.' + qi(k); let v = raw, not = false;
    if (v.startsWith('not.')) { not = true; v = v.slice(4); }
    const dot = v.indexOf('.'); if (dot < 0) throw httpErr(400, 'PGRST100', 'فیلتر نامعتبر: ' + k + '=' + raw);
    const op = v.slice(0, dot), val = v.slice(dot + 1);
    let sql;
    if (OPS[op]) sql = `${col} ${OPS[op]} ${P(op.endsWith('like') ? val.replace(/\*/g, '%') : val)}`;
    else if (op === 'is') { const m = { null: 'NULL', true: 'TRUE', false: 'FALSE', unknown: 'UNKNOWN' }[val.toLowerCase()]; if (!m) throw httpErr(400, 'PGRST100', 'is نامعتبر'); sql = `${col} IS ${m}`; }
    else if (op === 'in') { const m = val.match(/^\((.*)\)$/s); if (!m) throw httpErr(400, 'PGRST100', 'in نامعتبر'); sql = `${col} = ANY(${P(m[1] === '' ? [] : splitList(m[1]))})`; }
    else throw httpErr(400, 'PGRST100', 'عملگر پشتیبانی نمی‌شود: ' + op);
    where.push(not ? `NOT (${sql})` : sql);
  }
  let sel = '_t.*';
  const s = sp.get('select');
  if (s && s.trim() !== '*') sel = s.split(',').map(x => x.trim()).filter(Boolean).map(c => '_t.' + qi(c)).join(', ');
  let order = '';
  const o = sp.get('order');
  if (o) order = ' ORDER BY ' + o.split(',').map(t => { const [c, ...m] = t.trim().split('.'); let r = '_t.' + qi(c);
    for (const x of m) { if (x === 'asc') r += ' ASC'; else if (x === 'desc') r += ' DESC'; else if (x === 'nullsfirst') r += ' NULLS FIRST'; else if (x === 'nullslast') r += ' NULLS LAST'; else throw httpErr(400, 'PGRST100', 'order نامعتبر'); }
    return r; }).join(', ');
  const lim = sp.get('limit'), off = sp.get('offset');
  const page = (lim != null ? ' LIMIT ' + Math.max(0, parseInt(lim, 10) || 0) : '') + (off != null ? ' OFFSET ' + Math.max(0, parseInt(off, 10) || 0) : '');
  return { where: where.length ? ' WHERE ' + where.join(' AND ') : '', params, sel, order, page };
}
const prefer = req => { const o = {}; String(req.headers.prefer || '').split(',').forEach(p => { const [k, v] = p.trim().split('='); if (k) o[k] = v || true; }); return o; };

// ---------- JWT (HS256) ----------
function jwtSign(claims, secret) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), p = b64u(JSON.stringify(claims));
  return h + '.' + p + '.' + crypto.createHmac('sha256', secret).update(h + '.' + p).digest('base64url');
}
function jwtVerify(tok, secret) {
  const [h, p, s] = String(tok).split('.'); if (!h || !p || !s) return null;
  const want = Buffer.from(crypto.createHmac('sha256', secret).update(h + '.' + p).digest('base64url')), got = Buffer.from(s);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  let c; try { c = JSON.parse(Buffer.from(p, 'base64url').toString()); } catch { return null; }
  if (c.exp && c.exp * 1000 < Date.now()) return { expired: true };
  return c;
}

// ---------- SSRF (fb-conn) ----------
const PRIVATE = [/^localhost$/i, /^0\.0\.0\.0$/, /^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^::1$/i, /^fe80:/i, /^fc00:/i, /^fd/i, /\.local$/i, /^metadata\./i];
const BAD_HDR = /^(host|content-length|connection|proxy-|cookie$)/i;

const PAGE_MAX = 3145728;
// خواندن صفحهٔ وب برای دستیار (page: true؛ همتای readPage در supabase/functions/fb-conn)
async function readPage(r) {
  const type = r.headers.get('content-type') || '', out = { status: r.status, body: '', type, location: r.headers.get('location') || undefined, cut: false };
  if (!r.body || (type && !/text|html|xml|json|javascript/i.test(type))) { if (r.body) await r.body.cancel(); return out; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  while (n < PAGE_MAX) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; }
  if (n >= PAGE_MAX) { out.cut = true; rd.cancel().catch(() => {}); }
  const all = Buffer.concat(parts), cs = (type.match(/charset=["']?([\w-]+)/i) || all.subarray(0, 4096).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  let dec; try { dec = new TextDecoder(cs); } catch { dec = new TextDecoder(); }
  out.body = dec.decode(all.subarray(0, PAGE_MAX)); return out;
}
// دروازه درون شبکهٔ سازمان است: نامی که به نشانی خصوصی می‌رسد هم برای خواندن صفحه بسته است
async function hostPrivate(h) {
  try { return (await dns.lookup(h, { all: true })).some(a => PRIVATE.some(re => re.test(a.address.replace(/^::ffff:/i, '')))); } catch { return false; }
}

export async function createMain(env = process.env) {
  if (!env.MAIN_DB_URL) throw new Error('MAIN_DB_URL تنظیم نشده است');
  const K = mainKeys(env);
  if (!K.jwt || !K.anon) throw new Error('برای حالت پایگاه اصلی GATEWAY_SECRET یا MAIN_JWT_SECRET و MAIN_ANON_KEY لازم است');
  let pg; try { pg = (await import('pg')).default; } catch { throw new Error('درایور «pg» روی سرور دروازه نصب نیست (npm i pg)'); }
  const u = new URL(env.MAIN_DB_URL);
  const pool = new pg.Pool({ connectionString: env.MAIN_DB_URL, max: Number(env.MAIN_POOL) || 10, connectionTimeoutMillis: 15000,
    ssl: u.searchParams.get('sslmode') && u.searchParams.get('sslmode') !== 'disable' ? { rejectUnauthorized: u.searchParams.get('sslmode') === 'verify-full' } : undefined });
  const TTL = Number(env.MAIN_JWT_TTL) || 3600, signup = env.MAIN_SIGNUP === '1', maxFile = Number(env.MAIN_MAX_FILE) || 52428800;

  async function init(log = () => {}) {
    const dir = sqlDir(env); if (!dir) throw new Error('پوشهٔ SQLهای برنامه (supabase/) پیدا نشد؛ SQL_DIR را بدهید');
    const c = await pool.connect();
    try {
      await c.query('set client_min_messages = warning');
      await c.query(fs.readFileSync(path.join(HERE, 'main', 'shim.sql'), 'utf8')); log('shim');
      for (const f of SQL_ORDER) { const p = path.join(dir, f + '.sql'); if (fs.existsSync(p)) { await c.query(fs.readFileSync(p, 'utf8')); log(f); } }
    } finally { c.release(); }
  }
  async function setUser(email, password, { sup = false, admin = false } = {}) {
    const am = {}; if (sup) am.fb_super = true; if (admin) am.fb_role = 'admin';
    const r = await pool.query(`insert into auth.users(email, encrypted_password, raw_app_meta_data) values (lower($1), extensions.crypt($2, extensions.gen_salt('bf')), '{"provider":"email","providers":["email"]}'::jsonb || $3::jsonb)
      on conflict (email) do update set encrypted_password = excluded.encrypted_password, raw_app_meta_data = auth.users.raw_app_meta_data || $3::jsonb, updated_at = now() returning id`, [email, password, JSON.stringify(am)]);
    return r.rows[0].id;
  }

  // ---------- تراکنش با نقش ----------
  async function tx(claims, fn) {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query("select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)", [claims.role, JSON.stringify(claims)]);
      const r = await fn(c); await c.query('commit'); return r;
    } catch (e) { try { await c.query('rollback'); } catch {} throw e; }
    finally { c.release(); }
  }
  // نقش درخواست: apikey لازم است؛ Bearer = کلید عمومی ⇒ anon، JWT معتبر ⇒ ادعاهای آن، کلید سرویس ⇒ service_role
  function who(req, { needKey = true } = {}) {
    const key = String(req.headers.apikey || ''), bear = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const isKey = k => k && (k === K.anon || (K.service && k === K.service));
    if (needKey && !isKey(key) && !isKey(bear)) throw httpErr(401, 'PGRST301', 'No API key found in request', { hint: 'کلید عمومی (apikey) پایگاه اصلی نادرست است' });
    if (!bear || bear === K.anon) return { role: 'anon' };
    if (K.service && bear === K.service) return { role: 'service_role' };
    const c = jwtVerify(bear, K.jwt);
    if (!c) throw httpErr(401, 'PGRST301', 'JWT invalid');
    if (c.expired) throw httpErr(401, 'PGRST303', 'JWT expired');
    if (!['anon', 'authenticated', 'service_role'].includes(c.role)) throw httpErr(401, 'PGRST301', 'JWT role invalid');
    return c;
  }

  // ---------- auth ----------
  const userJson = r => ({ id: r.id, aud: r.aud, role: r.role, email: r.email, app_metadata: r.raw_app_meta_data || {}, user_metadata: r.raw_user_meta_data || {},
    created_at: r.created_at, updated_at: r.updated_at, last_sign_in_at: r.last_sign_in_at, email_confirmed_at: r.email_confirmed_at });
  async function session(r) {
    const now = Math.floor(Date.now() / 1000), rt = crypto.randomBytes(32).toString('base64url');
    await pool.query('insert into auth.refresh_tokens(token_hash, user_id, expires_at) values ($1, $2, now() + interval \'60 days\')', [sha(rt), r.id]);
    await pool.query('update auth.users set last_sign_in_at = now() where id = $1', [r.id]);
    const claims = { sub: r.id, aud: 'authenticated', role: 'authenticated', email: r.email, app_metadata: r.raw_app_meta_data || {}, user_metadata: r.raw_user_meta_data || {}, iat: now, exp: now + TTL, session_id: sha(rt).slice(0, 32) };
    return { access_token: jwtSign(claims, K.jwt), token_type: 'bearer', expires_in: TTL, expires_at: now + TTL, refresh_token: rt, user: userJson(r) };
  }
  const authFail = (msg = 'Invalid login credentials') => httpErr(400, 'invalid_grant', msg, { auth: true });
  async function authUser(token) {
    const c = jwtVerify(token, K.jwt); if (!c || c.expired || !c.sub) return null;
    const r = (await pool.query('select * from auth.users where id = $1 and (banned_until is null or banned_until < now())', [c.sub])).rows[0];
    return r ? userJson(r) : null;
  }
  async function auth(req, res, p, url, body) {
    if (p === '/auth/v1/health' || p === '/auth/v1/settings') return json(res, 200, { name: 'dbms-gateway-auth', external: { email: true }, disable_signup: !signup });
    if (req.method !== 'GET' && req.method !== 'OPTIONS' && p !== '/auth/v1/logout') who(req);
    if (p === '/auth/v1/token' && req.method === 'POST') {
      const b = await body.json(), g = url.searchParams.get('grant_type');
      if (g === 'password') {
        const r = (await pool.query('select * from auth.users where lower(email) = lower($1) and encrypted_password is not null and encrypted_password = extensions.crypt($2, encrypted_password) and (banned_until is null or banned_until < now())', [String(b.email || ''), String(b.password || '')])).rows[0];
        if (!r) throw authFail();
        return json(res, 200, await session(r));
      }
      if (g === 'refresh_token') {
        const h = sha(String(b.refresh_token || ''));
        const t = (await pool.query('update auth.refresh_tokens set revoked = true where token_hash = $1 and not revoked and expires_at > now() returning user_id', [h])).rows[0];
        if (!t) throw authFail('Invalid Refresh Token');
        const r = (await pool.query('select * from auth.users where id = $1 and (banned_until is null or banned_until < now())', [t.user_id])).rows[0];
        if (!r) throw authFail('User not found');
        return json(res, 200, await session(r));
      }
      throw httpErr(400, 'unsupported_grant_type', 'این نوع ورود روی دروازه پشتیبانی نمی‌شود', { auth: true });
    }
    if (p === '/auth/v1/signup' && req.method === 'POST') {
      if (!signup) throw httpErr(403, 'signup_disabled', 'Signups not allowed for this instance', { auth: true });
      const b = await body.json(); if (!b.email || String(b.password || '').length < 6) throw httpErr(400, 'validation_failed', 'ایمیل و رمز (دست‌کم ۶ نویسه) لازم است', { auth: true });
      const ex = (await pool.query('select 1 from auth.users where lower(email) = lower($1)', [b.email])).rows[0];
      if (ex) throw httpErr(422, 'user_already_exists', 'User already registered', { auth: true });
      const r = (await pool.query(`insert into auth.users(email, encrypted_password, raw_user_meta_data) values (lower($1), extensions.crypt($2, extensions.gen_salt('bf')), $3::jsonb) returning *`, [b.email, b.password, JSON.stringify(b.data || {})])).rows[0];
      return json(res, 200, await session(r));
    }
    if (p === '/auth/v1/logout' && req.method === 'POST') {
      const c = jwtVerify(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''), K.jwt);
      if (c && c.sub && !c.expired) await pool.query('update auth.refresh_tokens set revoked = true where user_id = $1', [c.sub]);
      return json(res, 204, null);
    }
    if (p === '/auth/v1/user') {
      const c = who(req, { needKey: false });
      if (!c.sub) throw httpErr(401, 'not_authenticated', 'نشست معتبر نیست', { auth: true });
      if (req.method === 'PUT') {
        const b = await body.json();
        if (b.password != null) { if (String(b.password).length < 6) throw httpErr(422, 'weak_password', 'رمز دست‌کم ۶ نویسه باشد', { auth: true });
          await pool.query("update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')), updated_at = now() where id = $1", [c.sub, String(b.password)]); }
        if (b.email) await pool.query('update auth.users set email = lower($2), updated_at = now() where id = $1', [c.sub, String(b.email)]);
        if (b.data && typeof b.data === 'object') await pool.query('update auth.users set raw_user_meta_data = raw_user_meta_data || $2::jsonb, updated_at = now() where id = $1', [c.sub, JSON.stringify(b.data)]);
      }
      const r = (await pool.query('select * from auth.users where id = $1', [c.sub])).rows[0];
      if (!r) throw httpErr(401, 'user_not_found', 'کاربر پیدا نشد', { auth: true });
      return json(res, 200, userJson(r));
    }
    if (p === '/auth/v1/authorize') throw httpErr(400, 'provider_disabled', 'ورود با گوگل روی پایگاه اصلی دروازه فعال نیست؛ با ایمیل و رمز وارد شوید.', { auth: true });
    throw httpErr(404, 'not_found', 'یافت نشد', { auth: true });
  }

  // ---------- rest: rpc ----------
  const fnCache = new Map();
  async function fnInfo(name) {
    const hit = fnCache.get(name); if (hit && hit.t > Date.now() - 60000) return hit.v;
    const r = await pool.query(`select p.proretset retset, format_type(p.prorettype, null) rettype, (p.prorettype = 'record'::regtype or t.typtype = 'c') comp,
        p.pronargs nargs, p.pronargdefaults ndef, coalesce(p.proargnames, '{}') names, coalesce(p.proargmodes::text[], '{}') modes,
        array(select format_type(x, null) from unnest(p.proargtypes) x) intypes
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type t on t.oid = p.prorettype
      where n.nspname = 'public' and p.proname = $1 and p.prokind = 'f'`, [name]);
    const v = r.rows.map(x => { const ins = []; let k = 0;
      x.names.forEach((nm, i) => { const m = x.modes[i] || 'i'; if (m === 'i' || m === 'b' || m === 'v') ins.push({ name: nm, type: x.intypes[k++] }); });
      if (!x.names.length) x.intypes.forEach(t => ins.push({ name: '', type: t }));
      return { ...x, ins, req: x.nargs - x.ndef }; });
    fnCache.set(name, { t: Date.now(), v }); return v;
  }
  function argExpr(a, v, P) {
    if (v === null || v === undefined) return `NULL::${a.type}`;
    if (/\[\]$/.test(a.type)) return `coalesce((select array_agg(_x) from json_array_elements_text(${P(JSON.stringify(Array.isArray(v) ? v : [v]))}::json) _x), '{}')::${a.type}`;
    if (a.type === 'json' || a.type === 'jsonb') return `${P(JSON.stringify(v))}::${a.type}`;
    return `${P(typeof v === 'object' ? JSON.stringify(v) : String(v))}::${a.type}`;
  }
  async function rpc(claims, name, args) {
    qi(name);
    const cands = await fnInfo(name), keys = Object.keys(args || {});
    const f = cands.find(c => keys.every(k => c.ins.some(a => a.name === k)) && c.ins.slice(0, c.req).every(a => keys.includes(a.name)));
    if (!f) { fnCache.delete(name); throw httpErr(404, 'PGRST202', `Could not find the function public.${name}(${keys.join(', ')}) in the schema cache`); }
    const params = []; const P = v => { params.push(v); return '$' + params.length; };
    const call = `public.${qi(name)}(${f.ins.filter(a => keys.includes(a.name)).map(a => `${qi(a.name)} => ${argExpr(a, args[a.name], P)}`).join(', ')})`;
    const sql = f.rettype === 'void' ? `select ${call}, null::json as j`
      : !f.retset && !f.comp ? `select to_json(${call}) as j`
      : !f.retset ? `select to_json(_f) as j from ${call} _f`
      : f.comp ? `select coalesce(json_agg(_f), '[]') as j from ${call} _f`
      : `select coalesce(json_agg(_f._v), '[]') as j from ${call} as _f(_v)`;
    const r = await tx(claims, c => c.query(sql, params));
    return f.retset || f.comp ? (r.rows[0] ? r.rows[0].j : (f.retset ? [] : null)) : r.rows[0].j;
  }

  // ---------- rest: جدول‌ها ----------
  async function pkCols(table) {
    const r = await pool.query(`select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
      where i.indrelid = ('public.' || quote_ident($1))::regclass and i.indisprimary`, [table]);
    return r.rows.map(x => x.attname);
  }
  async function table(req, res, claims, t, url, body) {
    const T = 'public.' + qi(t), pf = prefer(req), rep = pf.return === 'representation';
    if (req.method === 'GET' || req.method === 'HEAD') {
      const q = parseQuery(url.searchParams);
      const r = await tx(claims, c => c.query(`select coalesce(json_agg(_s), '[]') as j from (select ${q.sel} from ${T} _t${q.where}${q.order}${q.page}) _s`, q.params));
      return json(res, 200, r.rows[0].j);
    }
    if (req.method === 'POST') {
      const b = await body.json(), rows = Array.isArray(b) ? b : [b];
      if (!rows.length) return json(res, rep ? 201 : 201, rep ? [] : null);
      const cols = [...new Set(rows.flatMap(x => Object.keys(x || {})))]; cols.forEach(qi);
      const cl = cols.map(qi).join(', ');
      let conflict = '';
      if (pf.resolution === 'merge-duplicates' || pf.resolution === 'ignore-duplicates') {
        const oc = url.searchParams.get('on_conflict') ? url.searchParams.get('on_conflict').split(',').map(s => s.trim()) : await pkCols(t);
        oc.forEach(qi);
        const upd = cols.filter(c => !oc.includes(c));
        conflict = ` ON CONFLICT (${oc.map(qi).join(', ')}) ` + (pf.resolution === 'ignore-duplicates' || !upd.length ? 'DO NOTHING' : 'DO UPDATE SET ' + upd.map(c => `${qi(c)} = EXCLUDED.${qi(c)}`).join(', '));
      }
      const r = await tx(claims, c => c.query(`with _r as (insert into ${T} as _t (${cl}) select ${cl} from json_populate_recordset(null::${T}, $1::json)${conflict} returning _t.*) select coalesce(json_agg(_r), '[]') as j from _r`, [JSON.stringify(rows)]));
      return json(res, 201, rep ? r.rows[0].j : null);
    }
    if (req.method === 'PATCH') {
      const b = await body.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw httpErr(400, 'PGRST102', 'بدنهٔ PATCH باید شیء باشد');
      const cols = Object.keys(b); if (!cols.length) return json(res, rep ? 200 : 204, rep ? [] : null);
      const q = parseQuery(url.searchParams, 2);
      const r = await tx(claims, c => c.query(`with _r as (update ${T} as _t set ${cols.map(x => `${qi(x)} = _v.${qi(x)}`).join(', ')} from json_populate_record(null::${T}, $1::json) _v${q.where} returning _t.*) select coalesce(json_agg(_r), '[]') as j from _r`, [JSON.stringify(b), ...q.params]));
      return json(res, rep ? 200 : 204, rep ? r.rows[0].j : null);
    }
    if (req.method === 'DELETE') {
      const q = parseQuery(url.searchParams);
      const r = await tx(claims, c => c.query(`with _r as (delete from ${T} as _t${q.where} returning _t.*) select coalesce(json_agg(_r), '[]') as j from _r`, q.params));
      return json(res, rep ? 200 : 204, rep ? r.rows[0].j : null);
    }
    throw httpErr(405, 'PGRST117', 'روش پشتیبانی نمی‌شود');
  }

  // ---------- storage ----------
  const objName = parts => parts.map(s => decodeURIComponent(s)).join('/');
  const stErr = (status, error, message) => httpErr(status, error, message, { storage: true });
  async function storage(req, res, p, body) {
    const seg = p.slice('/storage/v1/object'.length).split('/').filter(Boolean);
    if (seg[0] === 'public' && (req.method === 'GET' || req.method === 'HEAD')) {
      const bk = decodeURIComponent(seg[1] || ''), name = objName(seg.slice(2));
      const r = (await pool.query('select o.data, o.metadata from storage.objects o join storage.buckets b on b.id = o.bucket_id where b.public and o.bucket_id = $1 and o.name = $2', [bk, name])).rows[0];
      if (!r) throw stErr(404, 'not_found', 'Object not found');
      return bin(res, r.data, r.metadata.mimetype);
    }
    const claims = who(req);
    if (req.method === 'GET' || req.method === 'HEAD') {
      const s = seg[0] === 'authenticated' ? seg.slice(1) : seg, bk = decodeURIComponent(s[0] || ''), name = objName(s.slice(1));
      const r = (await tx(claims, c => c.query('select data, metadata from storage.objects where bucket_id = $1 and name = $2', [bk, name]))).rows[0];
      if (!r) throw stErr(404, 'not_found', 'Object not found');
      return bin(res, r.data, r.metadata.mimetype);
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      const bk = decodeURIComponent(seg[0] || ''), name = objName(seg.slice(1));
      if (!bk || !name) throw stErr(400, 'invalid_key', 'نام فایل لازم است');
      const b = (await pool.query('select file_size_limit, allowed_mime_types from storage.buckets where id = $1', [bk])).rows[0];
      if (!b) throw stErr(404, 'bucket_not_found', 'Bucket not found');
      const lim = Math.min(Number(b.file_size_limit) || maxFile, maxFile), data = await body.raw(lim);
      const mime = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0];
      const up = String(req.headers['x-upsert'] || '') === 'true' || req.method === 'PUT';
      const meta = JSON.stringify({ mimetype: mime, size: data.length, cacheControl: String(req.headers['cache-control'] || 'max-age=3600') });
      let r;
      try { r = await tx(claims, c => c.query(`insert into storage.objects(bucket_id, name, metadata, data) values ($1, $2, $3::jsonb, $4)
        ${up ? 'on conflict (bucket_id, name) do update set metadata = excluded.metadata, data = excluded.data, updated_at = now()' : ''} returning id`, [bk, name, meta, data])); }
      catch (e) { if (e.code === '23505') throw stErr(409, 'Duplicate', 'The resource already exists'); if (e.code === '42501') throw stErr(403, 'Unauthorized', 'new row violates row-level security policy'); throw e; }
      return json(res, 200, { Key: bk + '/' + name, Id: r.rows[0].id });
    }
    if (req.method === 'DELETE') {
      const bk = decodeURIComponent(seg[0] || '');
      let names; if (seg.length > 1) names = [objName(seg.slice(1))]; else { const b = await body.json(); names = Array.isArray(b.prefixes) ? b.prefixes.map(String) : []; }
      const r = await tx(claims, c => c.query('with _r as (delete from storage.objects where bucket_id = $1 and name = any($2) returning name, bucket_id) select coalesce(json_agg(_r), \'[]\') as j from _r', [bk, names]));
      return json(res, 200, r.rows[0].j);
    }
    throw stErr(405, 'method', 'روش پشتیبانی نمی‌شود');
  }

  // ---------- functions ----------
  async function functions(req, res, p, url, body) {
    const name = p.split('/')[3] || '';
    if (name === 'fb-hook') {
      const k = url.searchParams.get('k') || '';
      if (!/^[0-9a-f]{64}$/.test(k)) return json(res, 400, { error: 'k (64-hex key) required' });
      const call = async (fn, a) => { try { return await rpc({ role: 'anon' }, fn, a); } catch (e) { return { error: e.message }; } };
      if (req.method === 'GET') { const nm = url.searchParams.get('name') || ''; if (!nm) return json(res, 400, { error: 'name required' });
        const r = await call('fb_hook_get', { k, name: nm }); return json(res, r && r.error ? (r.error === 'not found' ? 404 : 400) : 200, r); }
      if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed' });
      const raw = (await body.raw(65536)).toString('utf8'); let b = {};
      if (raw.trim()) { try { b = JSON.parse(raw); } catch { b = Object.fromEntries(new URLSearchParams(raw)); } }
      let signal = url.searchParams.get('signal') || '', data = b;
      if (!signal && b && typeof b === 'object' && !Array.isArray(b) && typeof b.signal === 'string') { signal = b.signal; data = b.data ?? {}; }
      if (!signal) return json(res, 400, { error: 'signal required (?signal=… or {"signal":…})' });
      if (data === null || typeof data !== 'object') data = { value: data };
      const r = await call('fb_hook_push', { k, signal, payload: data });
      return json(res, r && r.error ? (r.error === 'unknown key' ? 404 : 400) : 200, r);
    }
    if (name === 'fb-conn') {
      if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed', max: 8388608 });
      let spec; try { spec = JSON.parse((await body.raw(16777216)).toString('utf8') || '{}'); } catch { return json(res, 400, { error: 'invalid JSON' }); }
      const method = String(spec.method || 'GET').toUpperCase(); if (!/^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(method)) return json(res, 400, { error: 'bad method' });
      let target; try { target = new URL(String(spec.url || '')); } catch { return json(res, 400, { error: 'bad url' }); }
      if (target.protocol !== 'https:') return json(res, 400, { error: 'only https is allowed' });
      const h = target.hostname.toLowerCase().replace(/^\[|\]$/g, ''), self = String(req.headers.host || '').split(':')[0].toLowerCase();
      if (!h || h === self || PRIVATE.some(re => re.test(h)) || (env.MAIN_PUBLIC_HOST && h === env.MAIN_PUBLIC_HOST.toLowerCase())) return json(res, 403, { error: 'host not allowed' });
      if (spec.page === true && await hostPrivate(h)) return json(res, 403, { error: 'host not allowed' });
      const headers = {}; if (spec.headers && typeof spec.headers === 'object') for (const [k, v] of Object.entries(spec.headers)) if (!BAD_HDR.test(k) && typeof v === 'string') headers[k] = v;
      const opt = { method, headers, redirect: 'manual', signal: AbortSignal.timeout(Math.min(120000, Math.max(5000, Number(spec.timeout) || 30000))) };
      if (method !== 'GET' && method !== 'HEAD' && spec.body != null) { opt.body = typeof spec.body === 'string' ? spec.body : JSON.stringify(spec.body); if (!headers['content-type'] && !headers['Content-Type']) headers['content-type'] = 'application/json'; }
      const gone = new AbortController(); res.on('close', () => { if (!res.writableEnded) gone.abort(); }); opt.signal = AbortSignal.any([opt.signal, gone.signal]);
      // پاسخ دیر: پس از ۸ ثانیه وضعیت ۲۰۰ و هر ۸ ثانیه یک فاصلهٔ خالی، تا شبکه اتصال بی‌داده را نبندد (مانند supabase/functions/fb-conn)
      let live = false; const beat = setInterval(() => { if (!live) { live = true; res.writeHead(200, { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' }); } res.write(' \n'); }, Number(env.CONN_BEAT_MS) || 8000);
      const out = (st, o) => { clearInterval(beat); return live ? void res.end(JSON.stringify(o)) : json(res, st, o); };
      try { const r = await fetch(target, opt); if (spec.page === true) return out(200, await readPage(r)); const txt = await r.text(); let b = txt; try { b = txt ? JSON.parse(txt) : ''; } catch {} return out(200, { status: r.status, body: b }); }
      catch (e) { return out(502, { error: 'upstream fetch failed: ' + (e.name === 'TimeoutError' ? 'upstream timeout' : e.message) }); }
    }
    if (name === 'bale-relay') {
      if (req.method !== 'GET' && req.method !== 'POST') return json(res, 405, { ok: false, error_code: 405, description: 'method not allowed' });
      const m = p.match(/\/((?:file\/)?bot[^/]+\/[A-Za-z0-9_./-]+)$/);
      if (!m || m[1].includes('..')) return json(res, 400, { ok: false, error_code: 400, description: 'مسیر باید /bot<token>/<method> یا /file/bot<token>/<path> باشد' });
      const b = req.method === 'POST' ? await body.raw(20 * 1024 * 1024) : undefined, headers = {};
      if (req.headers['content-type']) headers['content-type'] = req.headers['content-type'];
      let r; try { r = await fetch(`https://tapi.bale.ai/${m[1]}${url.search}`, { method: req.method, headers, body: b }); }
      catch (e) { return json(res, 502, { ok: false, error_code: 502, description: 'دسترسی واسط به API بله ممکن نشد: ' + e.message }); }
      return bin(res, Buffer.from(await r.arrayBuffer()), r.headers.get('content-type') || 'application/octet-stream', r.status);
    }
    return json(res, 404, { error: 'تابع یافت نشد: ' + name });
  }

  // ---------- پاسخ‌ها ----------
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, prefer, range, x-upsert, cache-control, x-client-info, accept-profile, content-profile',
    'access-control-allow-methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS', 'access-control-expose-headers': 'content-range', 'access-control-max-age': '86400' };
  function json(res, code, o) { res.writeHead(code, { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(code === 204 ? undefined : JSON.stringify(o)); }
  function bin(res, buf, type, code = 200) { res.writeHead(code, { ...CORS, 'content-type': type || 'application/octet-stream', 'content-length': buf.length, 'cache-control': 'private, max-age=0' }); res.end(buf); }
  const reader = req => { let used = false; const raw = lim => new Promise((ok, no) => { if (used) return ok(Buffer.alloc(0)); used = true; const ch = []; let n = 0;
      req.on('data', c => { n += c.length; if (n > lim) { no(httpErr(413, 'PGRST413', 'حجم درخواست زیاد است')); req.destroy(); } else ch.push(c); }); req.on('end', () => ok(Buffer.concat(ch))); req.on('error', no); });
    return { raw, json: async (lim = 25e6) => { const b = await raw(lim); if (!b.length) return {}; try { return JSON.parse(b.toString('utf8')); } catch { throw httpErr(400, 'PGRST102', 'JSON نامعتبر'); } } }; };
  function fail(res, e, claims) {
    if (e.auth) return json(res, e.status, { error: e.pgcode, error_description: e.message, msg: e.message, code: e.status });
    if (e.storage) return json(res, e.status, { statusCode: String(e.status), error: e.pgcode, message: e.message });
    if (e.status) return json(res, e.status, { code: e.pgcode, message: e.message, details: null, hint: e.hint || null });
    if (e.code && /^[0-9A-Z]{5}$/.test(e.code)) { // خطای PostgreSQL
      const st = e.code === '42501' ? (claims && claims.role === 'anon' ? 401 : 403) : e.code === '42P01' || e.code === '42883' ? 404 : e.code === '23505' || e.code === '23503' ? 409 : e.code === '57014' ? 504 : e.code.startsWith('08') || e.code.startsWith('53') ? 503 : 400;
      return json(res, st, { code: e.code, message: e.message, details: e.detail || null, hint: e.hint || null });
    }
    console.error(e); return json(res, 500, { code: 'PGRST000', message: 'خطای داخلی پایگاه اصلی: ' + (e.message || e) });
  }
  const PREFIX = /^\/(auth|rest|storage|functions)\/v1(\/|$)/;
  async function handle(req, res, url) {
    const p = url.pathname.replace(/\/+$/, '');
    if (!PREFIX.test(p + '/')) return false;
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return true; }
    const body = reader(req); let claims = null;
    try {
      if (p.startsWith('/auth/v1')) await auth(req, res, p, url, body);
      else if (p.startsWith('/storage/v1/object')) await storage(req, res, p, body);
      else if (p.startsWith('/functions/v1/')) await functions(req, res, p, url, body);
      else if (p.startsWith('/rest/v1/rpc/') && req.method === 'POST') { claims = who(req); json(res, 200, await rpc(claims, decodeURIComponent(p.slice(13)), await body.json())); }
      else if (/^\/rest\/v1\/[A-Za-z_][A-Za-z0-9_]*$/.test(p)) { claims = who(req); await table(req, res, claims, p.slice(9), url, body); }
      else if (p === '/rest/v1') { who(req); json(res, 200, { swagger: '2.0', info: { title: 'dbms-gateway main' } }); }
      else json(res, 404, { code: 'PGRST125', message: 'یافت نشد' });
    } catch (e) { if (!res.headersSent) fail(res, e, claims); }
    return true;
  }
  return { handle, init, setUser, authUser, rpc, keys: K, pool, close: () => pool.end() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...a] = process.argv.slice(2);
  const env = process.env;
  if (cmd === 'keys') { const k = mainKeys(env); console.log('anon (کلید عمومی برای برنامه):', k.anon || '— GATEWAY_SECRET را بدهید'); process.exit(0); }
  const m = await createMain(env);
  try {
    if (cmd === 'init') { await m.init(f => console.log('✓', f)); console.log('پایگاه اصلی آماده است. کلید عمومی:', m.keys.anon); }
    else if (cmd === 'user') {
      const [email, pw] = a.filter(x => !x.startsWith('--'));
      if (!email || !pw) throw new Error('استفاده: node main.mjs user <email> <password> [--super] [--admin]');
      const id = await m.setUser(email, pw, { sup: a.includes('--super'), admin: a.includes('--admin') });
      console.log('کاربر ثبت شد:', email, id);
    } else console.log('استفاده: node main.mjs init | keys | user <email> <password> [--super] [--admin]');
  } catch (e) { console.error('خطا:', e.message); process.exitCode = 1; }
  finally { await m.close(); }
}
