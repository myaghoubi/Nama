// دروازهٔ SQL برای «مدیریت سیستم‌های اطلاعاتی» — روش ۲: Oracle / SQL Server / MySQL / PostgreSQL / SQLite
// فقط یک واسط HTTP→پایگاه‌داده است؛ جدول‌ها و SQL را خود برنامه می‌سازد. رشتهٔ اتصال فقط روی همین سرور (رمزشده) می‌ماند.
// اجرا: GATEWAY_SECRET=... SUPABASE_URL=... SUPABASE_ANON_KEY=... node server.mjs
// یا بدون Supabase (از 1.96.0): GATEWAY_SECRET=... MAIN_DB_URL=postgres://... node server.mjs ← main.mjs (پایگاه اصلی روی PostgreSQL)
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { connect, hostOf, parseConn, TYPES } from './adapters.mjs';
import { createHub, gwInstanceId } from './hub.mjs';
import { checkSql } from './sqlguard.mjs';
import { createMain } from './main.mjs';

export function createGateway(env = process.env) {
  const need = k => { if (!env[k]) throw new Error(k + ' تنظیم نشده است'); return env[k]; };
  const SECRET = need('GATEWAY_SECRET');
  // حالت «پایگاه اصلی» (از 1.96.0): با MAIN_DB_URL خود دروازه جای Supabase را می‌گیرد (main.mjs) و SUPABASE_URL لازم نیست
  let mainErr = null;
  const mainP = env.MAIN_DB_URL ? createMain(env).then(async m => { if (env.MAIN_INIT === '1') { await m.init(); console.log('main: SQLها اجرا شد'); } return m; })
    .catch(e => { mainErr = e; console.error('main:', e.message); return null; }) : null;
  const SB_URL = mainP ? '' : need('SUPABASE_URL').replace(/\/+$/, ''), SB_ANON = mainP ? '' : need('SUPABASE_ANON_KEY');
  const allowSqlite = env.ALLOW_SQLITE === '1', dataDir = env.DATA_DIR || './data', file = path.join(dataDir, 'instances.json');
  const hosts = (env.ALLOWED_DB_HOSTS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const key = crypto.createHash('sha256').update('enc:' + SECRET).digest();
  const enc = t => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(t, 'utf8'), c.final()]); return [iv, c.getAuthTag(), ct].map(b => b.toString('base64')).join('.'); };
  const dec = s => { const [iv, tag, ct] = s.split('.').map(x => Buffer.from(x, 'base64')), d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag); return Buffer.concat([d.update(ct), d.final()]).toString('utf8'); };
  const sha = s => crypto.createHash('sha256').update(s).digest('hex');
  const E = (code, msg) => Object.assign(new Error(msg), { code });
  // نگهبان SQL (از 1.128.0): strict (پیش‌فرض) فقط دستورهای خود برنامه؛ warn اجرا می‌کند و در کنسول هشدار می‌دهد؛ off مانند قبل هر SQL
  const sqlMode = ['strict', 'warn', 'off'].includes(env.GATEWAY_SQL) ? env.GATEWAY_SQL : 'strict', refused = [];
  let reg = {}; try { reg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const saveReg = () => { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(reg), { mode: 0o600 }); };
  const cache = new Map();
  function drv(id) { // Promise در حافظه: دو درخواست هم‌زمانِ نخست دو اتصال نسازند
    if (cache.has(id)) return cache.get(id);
    const r = reg[id]; if (!r) return null;
    const a = connect(r.type, dec(r.conn), { allowSqlite, dataDir }); cache.set(id, a); a.catch(() => { if (cache.get(id) === a) cache.delete(id); }); return a;
  }
  async function admin(req) {
    const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (mainP) { // نشست همین دروازه
      const m = await mainP; if (!m) throw E(503, 'پایگاه اصلی دروازه آماده نیست: ' + (mainErr && mainErr.message));
      const u = await m.authUser(t); if (!u) throw E(401, 'نشست پایگاه اصلی معتبر نیست؛ دوباره وارد شوید.');
      const am = u.app_metadata || {}; if (am.fb_role === 'admin' || am.fb_super === true) return u;
      const list = await m.rpc({ role: 'authenticated', sub: u.id, email: u.email, app_metadata: am }, 'fb_my_orgs', {}).catch(() => null);
      if (Array.isArray(list) && list.length) return u;
      throw E(403, 'فقط ادمین (app_metadata.fb_role = admin) یا مدیر یک سازمان مجاز است.');
    }
    const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + t } });
    const u = r.ok ? await r.json().catch(() => null) : null;
    if (!u) throw E(401, 'نشست Supabase معتبر نیست؛ دوباره وارد شوید.');
    const am = u.app_metadata || {};
    if (am.fb_role === 'admin' || am.fb_super === true) return u;
    // چندسازمانی: مدیر هر سازمان در دفتر سازمان‌ها (supabase/orgs.sql) هم مجاز است
    const o = await fetch(SB_URL + '/rest/v1/rpc/fb_my_orgs', { method: 'POST', headers: { apikey: SB_ANON, Authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: '{}' });
    const list = o.ok ? await o.json().catch(() => null) : null;
    if (Array.isArray(list) && list.length) return u;
    throw E(403, 'فقط ادمین Supabase (app_metadata.fb_role = admin) یا مدیر یک سازمان مجاز است.');
  }
  function check(type, conn) {
    if (!TYPES[type]) throw E(400, 'نوع پایگاه‌داده نامعتبر است');
    if (type === 'sqlite') { if (!allowSqlite) throw E(400, 'SQLite روی این دروازه فعال نیست (ALLOW_SQLITE=1)'); return; }
    const h = hostOf(type, conn).toLowerCase(); if (!h) throw E(400, 'آدرس سرور پایگاه‌داده خالی است');
    if (hosts.length && !hosts.includes(h)) throw E(403, 'این میزبان در فهرست مجاز دروازه (ALLOWED_DB_HOSTS) نیست');
  }
  const send = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type,x-key,x-client,x-room', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  const body = req => new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', c => { n += c.length; if (n > 25e6) { no(E(413, 'حجم درخواست زیاد است')); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { ok(ch.length ? JSON.parse(Buffer.concat(ch).toString()) : {}); } catch { no(E(400, 'JSON نامعتبر')); } }); });
  const ping = (a, type) => a.q('SELECT 1 AS x' + (type === 'oracle' ? ' FROM dual' : ''));
  // کدام درایورها نصب‌اند؟ (برای پیام روشن «npm i pg» در برنامه)
  let drvCache = null;
  const drivers = async () => { if (drvCache) return drvCache; const o = {};
    for (const [t, x] of Object.entries(TYPES)) { if (t === 'sqlite') { o[t] = allowSqlite; continue; } try { import.meta.resolve(x.driver); o[t] = true; } catch { o[t] = false; } } // فقط پیدا شدن بسته (Node ≥20.6)
    return (drvCache = o); };

  const instOk = (id, k) => { const r = reg[id], want = r ? Buffer.from(r.key) : null, got = Buffer.from(sha(k)); return !!r && want.length === got.length && crypto.timingSafeEqual(want, got); };
  const hub = createHub({ crypto, secret: SECRET, push: { enabled: env.GATEWAY_PUSH !== '0', maxClients: Number(env.PUSH_MAX_CLIENTS) || 2000 }, verifyInstance: instOk,
    verifyOrg: async (d, tok) => { let j = null;
      if (mainP) { const m = await mainP; j = m && await m.rpc({ role: 'anon' }, 'fb_org_resolve', { d, tok }).catch(() => null); }
      else { const r = await fetch(SB_URL + '/rest/v1/rpc/fb_org_resolve', { method: 'POST', headers: { apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON, 'content-type': 'application/json' }, body: JSON.stringify({ d, tok }) }).catch(() => null); j = r && r.ok ? await r.json().catch(() => null) : null; }
      return j && !j.error && j.org ? j.org.id : null; },
    verifyUser: async t => { if (mainP) { const m = await mainP; return !!(m && await m.authUser(t)); } const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + t } }).catch(() => null); return !!(r && r.ok); } });
  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    if (mainP && /^\/(auth|rest|storage|functions)\/v1(\/|$)/.test(url.pathname)) {
      const m = await mainP; if (!m) throw E(503, 'پایگاه اصلی دروازه آماده نیست: ' + (mainErr && mainErr.message));
      if (await m.handle(req, res, url)) return;
    }
    if (req.method === 'OPTIONS') return send(res, 204, {});
    const p = url.pathname.replace(/\/+$/, '') || '/';
    if (await hub.handle(req, res, url, send)) return; // ‎/ticket، ‎/events، ‎/notify
    // ‎/health (و ریشه): نشان می‌دهد این نشانی واقعاً دروازه است + درایورهای نصب‌شده (برنامه پیش از آزمایش اتصال بررسی می‌کند)
    if (req.method === 'GET' && (p === '/health' || p === '/')) {
      const h = { ok: true, gateway: 'dbms-sql', types: Object.keys(TYPES).filter(t => t !== 'sqlite' || allowSqlite), drivers: await drivers(), push: hub.stats(), sql: sqlMode };
      if (mainP) { const m = await mainP; h.main = m ? { ok: true, anon: m.keys.anon } : { ok: false, error: mainErr && mainErr.message }; } // کلید عمومی (publishable) برای پرکردن خودکار در برنامه
      return send(res, 200, h);
    }
    if (req.method === 'POST' && (p === '/test' || p === '/register')) {
      const u = await admin(req), b = await body(req); check(b.type, b.conn);
      let a; try { a = await connect(b.type, b.conn, { allowSqlite, dataDir }); await ping(a, b.type); }
      catch (e) { throw E(400, 'اتصال به پایگاه‌داده برقرار نشد: ' + (e.message || e)); }
      if (p === '/test') { await a.close(); return send(res, 200, { ok: true }); }
      // هر پایگاهِ هر مدیر یک نمونه؛ ثبت دوبارهٔ همان پایگاه کلیدش را عوض می‌کند
      const id = gwInstanceId(reg, u.id, b.type, b.conn, dec, parseConn, () => crypto.randomUUID()), k = crypto.randomBytes(24).toString('base64url');
      const old = cache.get(id); if (old) { try { await (await old).close(); } catch {} }
      cache.set(id, Promise.resolve(a)); reg[id] = { type: b.type, conn: enc(b.conn), key: sha(k), owner: u.id }; saveReg();
      return send(res, 200, { ok: true, instance: id, key: k });
    }
    if (req.method === 'POST' && p === '/sql') {
      const b = await body(req);
      if (!instOk(b.instance, String(req.headers['x-key'] || ''))) throw E(401, 'کلید یا شناسهٔ نمونه نامعتبر است.');
      if (typeof b.sql !== 'string' || b.sql.length > 2e6 || !Array.isArray(b.params || [])) throw E(400, 'درخواست نامعتبر');
      const why = sqlMode === 'off' ? '' : checkSql(reg[b.instance].type, b.sql, b.params, sha);
      if (why) { refused.push({ sql: b.sql.slice(0, 300), why }); if (refused.length > 50) refused.shift(); console.warn(`gateway: SQL ${sqlMode === 'warn' ? 'not in allow-list' : 'refused'} (${why}) inst=${String(b.instance).slice(0, 8)}: ${b.sql.replace(/\s+/g, ' ').slice(0, 200)}`);
        if (sqlMode === 'strict') throw E(403, 'این دستور SQL در دروازه مجاز نیست (فقط دستورهای خود برنامه پذیرفته می‌شود): ' + why); }
      const a = await drv(b.instance);
      try { const x = await a.q(b.sql, b.params || []);
        // کلاینت دارای X-Client خودش پس از پایان ارسال /notify دقیق می‌فرستد؛ بقیه (نسخه‌های قدیمی، ربات) از همین‌جا خبر داده می‌شوند
        if (x.changes > 0 && !req.headers['x-client'] && /^\s*(insert|update|delete|merge|replace)\b/i.test(b.sql)) hub.announce('inst:' + b.instance, '', { tables: [(/\b(?:into|update|from)\s+[\["`]?(\w+)/i.exec(b.sql) || [])[1] || ''].filter(Boolean) });
        return send(res, 200, x); }
      catch (e) { throw E(400, String(e.message || e)); }
    }
    return send(res, 404, { error: 'یافت نشد' });
  }
  // HTTPS مستقیم (از 1.90.0): TLS_CERT + TLS_KEY (PEM) یا TLS_PFX (+ TLS_PASSPHRASE)؛ بدون آن‌ها HTTP ساده (پشت nginx/Caddy)
  const tls = env.TLS_PFX ? { pfx: fs.readFileSync(env.TLS_PFX), passphrase: env.TLS_PASSPHRASE || undefined }
    : env.TLS_CERT || env.TLS_KEY ? { cert: fs.readFileSync(need('TLS_CERT')), key: fs.readFileSync(need('TLS_KEY')) } : null;
  const mk = tls ? (h) => https.createServer(tls, h) : (h) => http.createServer(h);
  const server = mk((req, res) => handle(req, res).catch(e => { if (!e.code) console.error(e); try { send(res, e.code && e.code < 600 ? e.code : 500, { error: e.code ? e.message : 'خطای داخلی دروازه: ' + (e.message || e) }); } catch {} }));
  server.tls = !!tls;
  server.hub = hub; server.sqlRefused = refused;
  server.closeAll = async () => { hub.close(); for (const a of cache.values()) try { await (await a).close(); } catch {} cache.clear(); if (mainP) { const m = await mainP; if (m) await m.close().catch(() => {}); } };
  server.main = mainP;
  return server;
}
import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = createGateway(); const port = Number(process.env.PORT) || 8787; s.listen(port, () => console.log('gateway listening on ' + (s.tls ? 'https ' : '') + ':' + port)); }
