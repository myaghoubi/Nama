// دروازهٔ SQL برای «مدیریت سیستم‌های اطلاعاتی» — روش ۲: Oracle / SQL Server / MySQL / PostgreSQL / SQLite
// فقط یک واسط HTTP→پایگاه‌داده است؛ جدول‌ها و SQL را خود برنامه می‌سازد. رشتهٔ اتصال فقط روی همین سرور (رمزشده) می‌ماند.
// اجرا: GATEWAY_SECRET=... SUPABASE_URL=... SUPABASE_ANON_KEY=... node server.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { connect, hostOf, TYPES } from './adapters.mjs';

export function createGateway(env = process.env) {
  const need = k => { if (!env[k]) throw new Error(k + ' تنظیم نشده است'); return env[k]; };
  const SECRET = need('GATEWAY_SECRET'), SB_URL = need('SUPABASE_URL').replace(/\/+$/, ''), SB_ANON = need('SUPABASE_ANON_KEY');
  const allowSqlite = env.ALLOW_SQLITE === '1', dataDir = env.DATA_DIR || './data', file = path.join(dataDir, 'instances.json');
  const hosts = (env.ALLOWED_DB_HOSTS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const key = crypto.createHash('sha256').update('enc:' + SECRET).digest();
  const enc = t => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(t, 'utf8'), c.final()]); return [iv, c.getAuthTag(), ct].map(b => b.toString('base64')).join('.'); };
  const dec = s => { const [iv, tag, ct] = s.split('.').map(x => Buffer.from(x, 'base64')), d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag); return Buffer.concat([d.update(ct), d.final()]).toString('utf8'); };
  const sha = s => crypto.createHash('sha256').update(s).digest('hex');
  const E = (code, msg) => Object.assign(new Error(msg), { code });
  let reg = {}; try { reg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const saveReg = () => { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(reg), { mode: 0o600 }); };
  const cache = new Map();
  async function drv(id) {
    if (cache.has(id)) return cache.get(id);
    const r = reg[id]; if (!r) return null;
    const a = await connect(r.type, dec(r.conn), { allowSqlite, dataDir }); cache.set(id, a); return a;
  }
  async function admin(req) {
    const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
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
  const send = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type,x-key', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  const body = req => new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', c => { n += c.length; if (n > 25e6) { no(E(413, 'حجم درخواست زیاد است')); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { ok(ch.length ? JSON.parse(Buffer.concat(ch).toString()) : {}); } catch { no(E(400, 'JSON نامعتبر')); } }); });
  const ping = (a, type) => a.q('SELECT 1 AS x' + (type === 'oracle' ? ' FROM dual' : ''));
  // کدام درایورها نصب‌اند؟ (برای پیام روشن «npm i pg» در برنامه)
  let drvCache = null;
  const drivers = async () => { if (drvCache) return drvCache; const o = {};
    for (const [t, x] of Object.entries(TYPES)) { if (t === 'sqlite') { o[t] = allowSqlite; continue; } try { import.meta.resolve(x.driver); o[t] = true; } catch { o[t] = false; } } // فقط پیدا شدن بسته (Node ≥20.6)
    return (drvCache = o); };

  async function handle(req, res) {
    if (req.method === 'OPTIONS') return send(res, 204, {});
    const p = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '') || '/';
    // ‎/health (و ریشه): نشان می‌دهد این نشانی واقعاً دروازه است + درایورهای نصب‌شده (برنامه پیش از آزمایش اتصال بررسی می‌کند)
    if (req.method === 'GET' && (p === '/health' || p === '/')) return send(res, 200, { ok: true, gateway: 'dbms-sql', types: Object.keys(TYPES).filter(t => t !== 'sqlite' || allowSqlite), drivers: await drivers() });
    if (req.method === 'POST' && (p === '/test' || p === '/register')) {
      const u = await admin(req), b = await body(req); check(b.type, b.conn);
      let a; try { a = await connect(b.type, b.conn, { allowSqlite, dataDir }); await ping(a, b.type); }
      catch (e) { throw E(400, 'اتصال به پایگاه‌داده برقرار نشد: ' + (e.message || e)); }
      if (p === '/test') { await a.close(); return send(res, 200, { ok: true }); }
      // هر ادمین یک نمونه؛ ثبت دوباره کلید و اتصال را عوض می‌کند
      const id = u.id, k = crypto.randomBytes(24).toString('base64url');
      const old = cache.get(id); if (old) { try { await old.close(); } catch {} }
      cache.set(id, a); reg[id] = { type: b.type, conn: enc(b.conn), key: sha(k) }; saveReg();
      return send(res, 200, { ok: true, instance: id, key: k });
    }
    if (req.method === 'POST' && p === '/sql') {
      const b = await body(req), r = reg[b.instance];
      const k = String(req.headers['x-key'] || ''), want = r ? Buffer.from(r.key) : null, got = Buffer.from(sha(k));
      if (!r || want.length !== got.length || !crypto.timingSafeEqual(want, got)) throw E(401, 'کلید یا شناسهٔ نمونه نامعتبر است.');
      if (typeof b.sql !== 'string' || b.sql.length > 2e6 || !Array.isArray(b.params || [])) throw E(400, 'درخواست نامعتبر');
      const a = await drv(b.instance);
      try { const x = await a.q(b.sql, b.params || []); return send(res, 200, x); }
      catch (e) { throw E(400, String(e.message || e)); }
    }
    return send(res, 404, { error: 'یافت نشد' });
  }
  const server = http.createServer((req, res) => handle(req, res).catch(e => { if (!e.code) console.error(e); try { send(res, e.code && e.code < 600 ? e.code : 500, { error: e.code ? e.message : 'خطای داخلی دروازه: ' + (e.message || e) }); } catch {} }));
  server.closeAll = async () => { for (const a of cache.values()) try { await a.close(); } catch {} cache.clear(); };
  return server;
}
import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = createGateway(); const port = Number(process.env.PORT) || 8787; s.listen(port, () => console.log('gateway listening on :' + port)); }
