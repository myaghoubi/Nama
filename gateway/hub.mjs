// هماهنگ‌کنندهٔ کلاینت‌ها (پیام زندهٔ تغییر، از 1.127.0) — منبع اصلی؛ همین تابع با tools/botbuild.mjs داخل bot/nama-bot.js هم گذاشته می‌شود
/* ── شروع هماهنگ‌کننده ──
   «اتاق» = کلاینت‌هایی که یک پایگاه مشترک دارند. نام اتاق را سرور از روی اعتبارنامه می‌سازد، نه کلاینت:
     inst:<شناسه>  ← {instance} + هدر X-Key (پایگاه پشت همین دروازه)
     org:<سازمان>  ← {org:{d,tok}} گواهی عضویت دستگاه؛ با fb_org_resolve پایگاه اصلی بررسی می‌شود
     main          ← {user:<توکن نشست Supabase>} سازمان پیش‌فرض (fb_items)
     db:<هش>       ← {db:<sha256 مشخصات اتصال>} پایگاه‌هایی که دروازه ندارند؛ دانستن هش یعنی داشتن رشتهٔ اتصال
   POST /ticket  ⇒ {ticket (یک‌بارمصرف، ۶۰ ثانیه), token (امضاشده، ۱ ساعت؛ در X-Room)}   — با X-Room معتبر، بلیت تازه بدون اعتبارنامه
   GET  /events?ticket=…&client=…  ⇒ SSE: hello، change {seq, at, items:[{c,id}], tables, more}
   POST /notify (X-Room، X-Client) {items:[{c,id}]} ⇒ به بقیهٔ همان اتاق
   POST /signal (X-Room، X-Client) {ch, c} ⇒ رویداد signal به بقیهٔ همان اتاق، بی‌درنگ و بدون ذخیره؛ c رمزشده است (js/17j-chatnet.js، از 1.172.0)
   رویداد left {client} ⇒ اتصال یک کلاینت همین اتاق بسته شد (حضور در گفتگوی همکاران، از 1.175.0)
   در change فقط نوع و شناسهٔ مورد فرستاده می‌شود، نه داده؛ پیام ازدست‌رفته بازپخش نمی‌شود ⇒ کلاینت پس از هر hello یک بار همگام می‌شود. */
function createHub(o) {
  const { crypto, secret, verifyInstance, verifyOrg, verifyUser } = o, log = o.log || (() => {});
  const cf = { enabled: true, heartbeatSec: 25, debounceMs: 250, maxClients: 2000, ticketMs: 60000, tokenMs: 3600000, ...(o.push || {}) };
  const E = (code, msg) => Object.assign(new Error(msg), { code });
  const hk = crypto.createHash('sha256').update('hub:' + secret).digest(), sig = s => crypto.createHmac('sha256', hk).update(s).digest('base64url');
  const rooms = new Map(), pend = new Map(), tickets = new Map(); let seq = 0, n = 0;
  const mkToken = room => { const p = Buffer.from(JSON.stringify([room, Date.now() + cf.tokenMs])).toString('base64url'); return p + '.' + sig(p); };
  const readToken = t => {
    const [p, s] = String(t || '').split('.'); if (!p || !s) return null; const a = Buffer.from(s), b = Buffer.from(sig(p));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try { const [room, exp] = JSON.parse(Buffer.from(p, 'base64url').toString()); return exp > Date.now() ? room : null; } catch { return null; }
  };
  async function roomOf(req, b) {
    const t = req.headers['x-room']; if (t) { const r = readToken(t); if (r) return r; }
    if (b.instance) { if (!(await verifyInstance(String(b.instance), String(req.headers['x-key'] || '')))) throw E(401, 'Instance key or id is not valid.'); return 'inst:' + b.instance; }
    if (b.org && b.org.d) { const id = verifyOrg && await verifyOrg(String(b.org.d), String(b.org.tok || '')); if (!id) throw E(401, 'Device membership is not valid.'); return 'org:' + id; }
    if (b.user) { if (!(verifyUser && await verifyUser(String(b.user)))) throw E(401, 'Session is not valid.'); return 'main'; }
    if (typeof b.db === 'string' && /^[0-9a-f]{64}$/.test(b.db)) return 'db:' + b.db;
    throw E(401, 'Credentials are required.');
  }
  const body = (req, max = 65536) => new Promise((ok, no) => { const ch = []; let k = 0; req.on('data', c => { k += c.length; if (k > max) { no(E(413, 'Request too large')); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { const j = ch.length ? JSON.parse(Buffer.concat(ch).toString()) : {}; ok(j && typeof j === 'object' ? j : {}); } catch { no(E(400, 'Invalid JSON')); } }); req.on('error', no); });
  const cleanItems = a => (Array.isArray(a) ? a : []).slice(0, 50).filter(x => x && typeof x.c === 'string').map(x => ({ c: x.c.slice(0, 40), id: String(x.id == null ? '' : x.id).slice(0, 200) }));
  function flush(room) {
    const p = pend.get(room); pend.delete(room); const set = rooms.get(room); if (!p || !set) return;
    const id = ++seq; let k = 0;
    for (const c of set) { // هر کلاینت فقط تغییرهای دیگران را می‌بیند
      const L = p.list.filter(x => !c.client || x.client !== c.client); if (!L.length) continue;
      const items = new Map(); L.forEach(x => x.items.forEach(i => items.set(i.c + '/' + i.id, i)));
      const all = [...items.values()], d = { seq: id, at: new Date().toISOString(), items: all.slice(0, 50), tables: [...new Set(L.flatMap(x => x.tables))].slice(0, 8), ...(all.length > 50 || L.some(x => x.more) ? { more: true } : {}) };
      if (c.res.writableLength > 1e6) { c.res.destroy(); continue; } // کلاینت کند؛ دوباره وصل و همگام می‌شود
      try { c.res.write(`id: ${id}\nevent: change\ndata: ${JSON.stringify(d)}\n\n`); k++; } catch {}
    }
    log(`[push] room=${room.slice(0, 16)} seq=${id} -> ${k} of ${set.size} clients`);
  }
  function announce(room, client, x = {}) {
    if (!cf.enabled || !rooms.has(room)) return 0;
    let p = pend.get(room); if (!p) { p = { list: [] }; pend.set(room, p); setTimeout(() => flush(room), cf.debounceMs); }
    if (p.list.length < 500) p.list.push({ client: client || '', items: cleanItems(x.items), tables: (x.tables || []).map(String).slice(0, 8), more: !!x.more || (x.items || []).length > 50 });
    return rooms.get(room).size;
  }
  const hb = setInterval(() => { const now = Date.now(); for (const [k, t] of tickets) if (t.exp < now) tickets.delete(k); for (const s of rooms.values()) for (const c of s) try { c.res.write(': hb\n\n'); } catch {} }, cf.heartbeatSec * 1000); hb.unref();
  // true ⇒ درخواست مال همین بخش بود
  async function handle(req, res, url, send) {
    const p = url.pathname.replace(/\/+$/, ''); if (!['/ticket', '/events', '/notify', '/signal'].includes(p)) return false;
    if (!cf.enabled) throw E(404, 'Push notifications are disabled on this gateway.');
    const cl = s => String(s || '').slice(0, 64);
    if (req.method === 'POST' && p === '/ticket') {
      const room = await roomOf(req, await body(req)); if (tickets.size >= 10000) throw E(503, 'Too many pending tickets.');
      const t = crypto.randomBytes(24).toString('base64url'); tickets.set(t, { room, exp: Date.now() + cf.ticketMs });
      send(res, 200, { ticket: t, token: mkToken(room), expires: cf.tokenMs / 1000 }); return true;
    }
    if (req.method === 'POST' && p === '/notify') {
      const b = await body(req), room = await roomOf(req, b);
      announce(room, cl(req.headers['x-client']), { items: b.items, more: b.more }); send(res, 200, { ok: true, online: (rooms.get(room) || new Set()).size }); return true;
    }
    if (req.method === 'POST' && p === '/signal') {
      const b = await body(req, 400000), room = await roomOf(req, b), me = cl(req.headers['x-client']); if (typeof b.c !== 'string' || typeof b.ch !== 'string') throw E(400, 'ch and c are required.');
      const m = `event: signal\ndata: ${JSON.stringify({ ch: b.ch.slice(0, 80), c: b.c })}\n\n`; let k = 0;
      for (const c of rooms.get(room) || []) { if (me && c.client === me) continue; if (c.res.writableLength > 2e6) continue; try { c.res.write(m); k++; } catch {} } // کلاینت کند این پیام را نمی‌گیرد
      send(res, 200, { ok: true, sent: k }); return true;
    }
    if (req.method === 'GET' && p === '/events') {
      const k = url.searchParams.get('ticket') || '', t = tickets.get(k); tickets.delete(k);
      if (!t || t.exp < Date.now()) throw E(401, 'Ticket is not valid; request a new one.');
      if (n >= cf.maxClients) throw E(503, 'Too many connected clients.');
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no', 'access-control-allow-origin': '*' });
      req.socket.setTimeout(0); req.socket.setNoDelay(true);
      const c = { res, client: cl(url.searchParams.get('client')) }; if (!rooms.has(t.room)) rooms.set(t.room, new Set()); rooms.get(t.room).add(c); n++;
      const bye = () => { const s = rooms.get(t.room); if (s && s.delete(c)) { n--; if (!s.size) rooms.delete(t.room); else if (c.client && ![...s].some(x => x.client === c.client)) for (const x of s) try { x.res.write(`event: left\ndata: ${JSON.stringify({ client: c.client })}\n\n`); } catch {} } }; res.on('close', bye); res.on('error', bye);
      res.write(`event: hello\ndata: ${JSON.stringify({ seq, heartbeat: cf.heartbeatSec })}\n\n`); return true;
    }
    throw E(405, 'Method not allowed');
  }
  return { handle, announce, enabled: cf.enabled, stats: () => cf.enabled ? { clients: n, rooms: rooms.size } : false, close() { clearInterval(hb); for (const s of rooms.values()) for (const c of s) try { c.res.end(); } catch {} } };
}
/* ── پایان هماهنگ‌کننده ── */
/* ── شروع شناسهٔ نمونه ──
   یک مدیر می‌تواند چند پایگاه ثبت کند؛ شناسهٔ نمونه دیگر شناسهٔ کاربر نیست (پیش از 1.127.0 پایگاه دوم، اولی را پاک می‌کرد).
   ثبت دوبارهٔ همان پایگاه (نوع، میزبان، پورت، نام، کاربر) توسط همان مدیر ⇒ همان شناسه با کلید تازه. */
function gwInstanceId(reg, uid, type, conn, dec, parse, newId) {
  const key = (t, c) => { const x = parse(t, c); return JSON.stringify([t, String(x.host || '').toLowerCase(), x.port || 0, x.db || x.file || '', x.user || '']); }, want = key(type, conn);
  for (const [id, r] of Object.entries(reg)) { if ((r.owner || id) !== uid) continue; try { if (key(r.type, dec(r.conn)) === want) return id; } catch {} }
  return newId();
}
/* ── پایان شناسهٔ نمونه ── */
export { createHub, gwInstanceId };
