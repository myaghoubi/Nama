// تابع واسط کانکتورها (از نسخهٔ 1.57.0) — پراکسی ساده برای رفع CORS در نودهای کانکتور فرایند.
//   POST /functions/v1/fb-conn   بدنهٔ JSON: { url, method, headers?, body?, timeout? }
//   پاسخ: { status, body }  (body متن یا JSON سرویس مقصد). خطا: { error }
// این تابع فقط درخواست را بازفرست می‌کند و چیزی ذخیره نمی‌کند. رمزها را کلاینت در headers/url می‌گذارد (مثل فراخوانی مستقیم).
// محافظت SSRF: فقط https؛ میزبان‌های محلی/خصوصی و نشانی پروژهٔ Supabase مسدودند؛ بدنه و زمان محدود است.
const cors: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization, apikey, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-max-age': '86400',
};
const json = (status: number, o: unknown) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });

const SELF = (() => { try { return new URL(Deno.env.get('SUPABASE_URL') ?? '').hostname.toLowerCase(); } catch { return ''; } })();
const PRIVATE = [
  /^localhost$/i, /^0\.0\.0\.0$/, /^127\./, /^10\./, /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^::1$/i, /^fe80:/i, /^fc00:/i, /^fd/i,
  /\.local$/i, /^metadata\./i, /^169\.254\.169\.254$/,
];
function hostBlocked(h: string): boolean {
  h = (h || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (SELF && h === SELF) return true;
  return PRIVATE.some((re) => re.test(h));
}
const BAD_HDR = /^(host|content-length|connection|proxy-|cookie$)/i;

const MAX_BODY = 8388608;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method not allowed', max: MAX_BODY }); // max: سقف بدنه برای برنامه (aiRelayMax)
  const raw = await req.text();
  if (raw.length > MAX_BODY) // گفتگو و فایل‌های دستیار هوشمند (1.122.0)
    return json(413, { error: 'payload too large' });
  let spec: any;
  try { spec = JSON.parse(raw || '{}'); } catch { return json(400, { error: 'invalid JSON' }); }
  const method = String(spec.method || 'GET').toUpperCase();
  if (!/^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(method)) return json(400, { error: 'bad method' });
  let target: URL;
  try { target = new URL(String(spec.url || '')); } catch { return json(400, { error: 'bad url' }); }
  if (target.protocol !== 'https:') return json(400, { error: 'only https is allowed' });
  if (hostBlocked(target.hostname)) return json(403, { error: 'host not allowed' });

  const headers: Record<string, string> = {};
  if (spec.headers && typeof spec.headers === 'object') {
    for (const [k, v] of Object.entries(spec.headers)) {
      if (!BAD_HDR.test(k) && typeof v === 'string') headers[k] = v;
    }
  }
  const opt: RequestInit = { method, headers, redirect: 'manual' };
  if (method !== 'GET' && method !== 'HEAD' && spec.body != null) {
    opt.body = typeof spec.body === 'string' ? spec.body : JSON.stringify(spec.body);
    if (!headers['content-type'] && !headers['Content-Type']) headers['content-type'] = 'application/json';
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), Math.min(120000, Math.max(5000, Number(spec.timeout) || 30000)));
  (opt as any).signal = ctl.signal;
  try {
    const r = await fetch(target.toString(), opt);
    const txt = await r.text();
    let body: unknown = txt;
    try { body = txt ? JSON.parse(txt) : ''; } catch { /* keep as text */ }
    return json(200, { status: r.status, body });
  } catch (e) {
    const msg = e && (e as Error).name === 'AbortError' ? 'upstream timeout' : ((e as Error).message || String(e));
    return json(502, { error: 'upstream fetch failed: ' + msg });
  } finally {
    clearTimeout(timer);
  }
});
