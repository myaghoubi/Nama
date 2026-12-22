// واسط API ربات بله برای مرورگر (از نسخهٔ 0.96.2)
// API بله (tapi.bale.ai) سرآیند Access-Control-Allow-Origin نمی‌فرستد، پس صفحهٔ وب نمی‌تواند پاسخ آن را بخواند.
// این تابع درخواست را بی‌تغییر به بله می‌فرستد و پاسخ را با سرآیندهای CORS برمی‌گرداند.
// فقط مسیرهای /bot<token>/<method> و /file/bot<token>/<path> و فقط به tapi.bale.ai؛ احراز هویت همان توکن ربات است
// (verify_jwt خاموش تا درخواست مرورگر «ساده» بماند و preflight نخواهد). چیزی ذخیره یا ثبت نمی‌شود.
const ORIGIN = 'https://tapi.bale.ai';
const cors: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization, apikey, x-client-info',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-max-age': '86400',
};
const bad = (status: number, description: string) =>
  new Response(JSON.stringify({ ok: false, error_code: status, description }), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'GET' && req.method !== 'POST') return bad(405, 'method not allowed');
  const u = new URL(req.url);
  const m = u.pathname.match(/\/((?:file\/)?bot[^/]+\/[A-Za-z0-9_./-]+)$/);
  if (!m || m[1].includes('..')) return bad(400, 'مسیر باید /bot<token>/<method> یا /file/bot<token>/<path> باشد');
  const body = req.method === 'POST' ? await req.arrayBuffer() : undefined;
  if (body && body.byteLength > 20 * 1024 * 1024) return bad(413, 'payload too large');
  const headers: Record<string, string> = {};
  const ct = req.headers.get('content-type'); if (ct) headers['content-type'] = ct;
  let r: Response;
  try { r = await fetch(`${ORIGIN}/${m[1]}${u.search}`, { method: req.method, headers, body }); }
  catch (e) { return bad(502, 'دسترسی واسط به API بله ممکن نشد: ' + (e instanceof Error ? e.message : String(e))); }
  const h = new Headers(cors);
  const rct = r.headers.get('content-type'); if (rct) h.set('content-type', rct);
  return new Response(r.body, { status: r.status, headers: h });
});
