// وب‌هوک فرایندها (از نسخهٔ 1.27.0) — نشانی ساده برای سامانه‌های بیرونی، بدون نیاز به سرآیند apikey:
//   POST /functions/v1/fb-hook?k=<کلید>&signal=<نام>   بدنهٔ JSON ⇒ سیگنال «نام» با این داده به پرونده‌های منتظر (WDP-17/21/25)
//   POST /functions/v1/fb-hook?k=<کلید>                 بدنه {"signal":"نام","data":{...}}
//   GET  /functions/v1/fb-hook?k=<کلید>&name=<نام>      دادهٔ منتشرشده با «hook:نام» در وظیفهٔ سرویس (WDP-18/22/26)
// فقط توابع fb_hook_push / fb_hook_get را با کلید publishable صدا می‌زند؛ چیزی جز همان‌ها ذخیره نمی‌شود. verify_jwt خاموش است.
const cors: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization, apikey, x-client-info',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-max-age': '86400',
};
const json = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
const URL0 = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
async function rpc(fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${URL0}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) return { error: (j && (j.message || j.hint)) || 'HTTP ' + r.status };
  return j;
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const u = new URL(req.url), k = u.searchParams.get('k') ?? '';
  if (!/^[0-9a-f]{64}$/.test(k)) return json(400, { error: 'k (64-hex key) required' });
  if (req.method === 'GET') {
    const name = u.searchParams.get('name') ?? '';
    if (!name) return json(400, { error: 'name required' });
    const r = await rpc('fb_hook_get', { k, name });
    return json(r && r.error ? (r.error === 'not found' ? 404 : 400) : 200, r);
  }
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });
  const raw = await req.text();
  if (raw.length > 65536) return json(413, { error: 'payload too large' });
  let body: any = {};
  if (raw.trim()) { try { body = JSON.parse(raw); } catch { const f = new URLSearchParams(raw); body = Object.fromEntries(f.entries()); } }
  let signal = u.searchParams.get('signal') ?? '', data: unknown = body;
  if (!signal && body && typeof body === 'object' && !Array.isArray(body) && typeof body.signal === 'string') { signal = body.signal; data = body.data ?? {}; }
  if (!signal) return json(400, { error: 'signal required (?signal=… or {"signal":…})' });
  if (data === null || typeof data !== 'object') data = { value: data };
  const r = await rpc('fb_hook_push', { k, signal, payload: data });
  return json(r && r.error ? (r.error === 'unknown key' ? 404 : 400) : 200, r);
});
