# دروازهٔ SQL (روش ۲)

واسط HTTP→پایگاه‌داده برای Oracle / SQL Server / MySQL / PostgreSQL / SQLite. جدول‌ها و SQL را خود برنامه می‌سازد؛ دروازه فقط اتصال را نگه می‌دارد (رشتهٔ اتصال رمزشده با AES‑256‑GCM در `DATA_DIR/instances.json`).

```
cd gateway
npm i pg            # یا mysql2 | mssql | oracledb
GATEWAY_SECRET=<رشتهٔ تصادفی بلند> SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=<anon> node server.mjs
```
پشت HTTPS قرار دهید. اختیاری: `ALLOWED_DB_HOSTS`، `ALLOW_SQLITE=1`، `DATA_DIR`، `PORT` (پیش‌فرض ۸۷۸۷). Dockerfile هم آماده است.

## عیب‌یابی
- `https://<نشانی دروازه>/health` را در مرورگر باز کنید؛ باید `{"ok":true,"gateway":"dbms-sql","types":[…],"drivers":{…}}` ببینید و درایور پایگاه شما (مثلاً `postgres`) `true` باشد؛ وگرنه `npm i pg` و اجرای دوبارهٔ دروازه.
- **HTTP 405** هیچ‌وقت از خود دروازه نیست: نشانی به وب‌سرور دیگری (IIS/Apache/nginx یا خودِ سایت برنامه) می‌رسد که POST را رد می‌کند. پورت دروازه (پیش‌فرض ۸۷۸۷) یا `proxy_pass` پراکسی را درست کنید.
- برنامه‌ای که با https باز است به دروازهٔ http وصل نمی‌شود (Mixed Content)؛ دروازه را پشت HTTPS بگذارید.

```nginx
server {
  listen 443 ssl; server_name gw.example.com;
  client_max_body_size 30m;
  location / { proxy_pass http://127.0.0.1:8787; proxy_set_header Host $host; }
}
```

API: `GET /health` ، `POST /test` و `POST /register` (Bearer ادمین Supabase) ، `POST /sql` (هدر `X-Key` + `{instance, sql, params}`).
