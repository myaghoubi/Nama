# دروازهٔ SQL (روش ۲)

واسط HTTP→پایگاه‌داده برای Oracle / SQL Server / MySQL / PostgreSQL / SQLite. جدول‌ها و SQL را خود برنامه می‌سازد؛ دروازه فقط اتصال را نگه می‌دارد (رشتهٔ اتصال رمزشده با AES‑256‑GCM در `DATA_DIR/instances.json`).

```
cd gateway
npm i pg            # یا mysql2 | mssql | oracledb
GATEWAY_SECRET=<رشتهٔ تصادفی بلند> SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=<anon> node server.mjs
```
پشت HTTPS قرار دهید. اختیاری: `ALLOWED_DB_HOSTS`، `ALLOW_SQLITE=1`، `DATA_DIR`، `PORT` (پیش‌فرض ۸۷۸۷). Dockerfile هم آماده است.

API: `GET /health` ، `POST /test` و `POST /register` (Bearer ادمین Supabase) ، `POST /sql` (هدر `X-Key` + `{instance, sql, params}`).
