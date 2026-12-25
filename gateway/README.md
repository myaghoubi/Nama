# دروازهٔ SQL (روش ۲)

واسط HTTP→پایگاه‌داده برای Oracle / SQL Server / MySQL / PostgreSQL / SQLite. جدول‌ها و SQL را خود برنامه می‌سازد؛ دروازه فقط اتصال را نگه می‌دارد (رشتهٔ اتصال رمزشده با AES‑256‑GCM در `DATA_DIR/instances.json`).

```
cd gateway
npm i pg            # یا mysql2 | mssql | oracledb
GATEWAY_SECRET=<رشتهٔ تصادفی بلند> SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=<anon> node server.mjs
```
پشت HTTPS قرار دهید. اختیاری: `ALLOWED_DB_HOSTS`، `ALLOW_SQLITE=1`، `DATA_DIR`، `PORT` (پیش‌فرض ۸۷۸۷). Dockerfile هم آماده است.

## پیام زندهٔ تغییرات (از 1.127.0)

دروازه تغییر هر دستگاه را به دستگاه‌های باز دیگر خبر می‌دهد (فقط نوع و شناسه، نه داده). برای پایگاه‌های پشت همین دروازه تنظیمی لازم نیست.

- مسیرها: `POST /ticket` (بلیت یک‌بارمصرف ۶۰ ثانیه‌ای)، `GET /events` (جریان SSE)، `POST /notify`.
- خاموش کردن: `GATEWAY_PUSH=0`؛ سقف اتصال‌ها: `PUSH_MAX_CLIENTS`.
- nginx، برای `/events`: `proxy_buffering off; proxy_read_timeout 1h;`
- اتصال‌ها در حافظهٔ همان فرایند است؛ با چند نمونهٔ هم‌زمان دروازه، پیام میان نمونه‌ها رد نمی‌شود (همگام‌سازی دوره‌ای جبران می‌کند).

## نگهبان SQL (از 1.128.0)

دروازه فقط دستورهایی را اجرا می‌کند که خود برنامه و ربات می‌سازند، روی `fb_items`، `fb_form_cols`، `fb_files` و جدول فرم‌ها (`frm_*`). بقیه با 403 رد و در کنسول ثبت می‌شوند.

- `GATEWAY_SQL=strict` پیش‌فرض؛ `warn` اجرا می‌کند و هشدار می‌نویسد؛ `off` مانند نسخه‌های پیش هر SQL را می‌پذیرد.
- این نگهبان جای کاربر محدود پایگاه را نمی‌گیرد: دارندهٔ کلید هنوز می‌تواند داده‌های برنامه را بخواند و ردیف‌ها را یکی‌یکی تغییر دهد.
- اگر گزارش یا ابزار دیگری از `/sql` استفاده می‌کند، برای آن اتصال جدا به پایگاه بسازید یا `off` بگذارید.

## عیب‌یابی
- `https://<نشانی دروازه>/health` را در مرورگر باز کنید؛ باید `{"ok":true,"gateway":"dbms-sql","types":[…],"drivers":{…}}` ببینید و درایور پایگاه شما (مثلاً `postgres`) `true` باشد؛ وگرنه `npm i pg` و اجرای دوبارهٔ دروازه.
- **HTTP 405** هیچ‌وقت از خود دروازه نیست: نشانی به وب‌سرور دیگری (IIS/Apache/nginx یا خودِ سایت برنامه) می‌رسد که POST را رد می‌کند. پورت دروازه (پیش‌فرض ۸۷۸۷) یا `proxy_pass` پراکسی را درست کنید.
- برنامه‌ای که با https باز است به دروازهٔ http وصل نمی‌شود (Mixed Content)؛ دروازه را پشت HTTPS بگذارید، یا خودش را با گواهی دامنه اجرا کنید:
  `TLS_CERT=/etc/letsencrypt/live/example.com/fullchain.pem TLS_KEY=/etc/letsencrypt/live/example.com/privkey.pem node server.mjs`
  (ویندوز: `TLS_PFX=cert.pfx TLS_PASSPHRASE=…`) ⇒ کنسول «gateway listening on https :8787» و نشانی `https://example.com:8787`.
- نشانی را کامل با `://` بنویسید: `https://example.com:8787`؛ `https//example.com:8787` نشانی نسبی است و به سایت خودِ برنامه می‌رود (برنامه از 1.90.0 آن را خودکار درست می‌کند).

```nginx
server {
  listen 443 ssl; server_name gw.example.com;
  client_max_body_size 30m;
  location / { proxy_pass http://127.0.0.1:8787; proxy_set_header Host $host; }
}
```

API: `GET /health` ، `POST /test` و `POST /register` (Bearer ادمین Supabase) ، `POST /sql` (هدر `X-Key` + `{instance, sql, params}`).

## حالت «پایگاه اصلی» — بدون Supabase (از 1.96.0)

با `MAIN_DB_URL` خودِ دروازه جای Supabase را روی یک PostgreSQL معمولی (نسخهٔ ۱۳ به بالا) می‌گیرد. همان نشانی‌هایی را پاسخ می‌دهد که برنامه از Supabase می‌خواهد:

- `/auth/v1`: ورود با ایمیل و رمز، تازه‌سازی توکن، مشخصات و تغییر رمز.
- `/rest/v1`: rpc و جدول‌ها با فیلترهای PostgREST.
- `/storage/v1`: فایل‌ها.
- `/functions/v1`: وب‌هوک، کانکتور و واسط بله.

همهٔ SQLهای پوشهٔ `supabase/` بی‌تغییر روی آن اجرا می‌شوند. سیاست‌های RLS و دسترسی‌ها مانند Supabase اعمال می‌شوند، چون هر درخواست با نقش `anon` یا `authenticated` و ادعاهای JWT اجرا می‌شود.

```
cd gateway && npm i pg
export GATEWAY_SECRET=<رشتهٔ تصادفی بلند> MAIN_DB_URL=postgres://fbm:<رمز>@127.0.0.1:5432/fbmain SQL_DIR=../supabase
node main.mjs init                                      # یک‌بار: پایه (main/shim.sql) + همهٔ SQLهای supabase/
node main.mjs user admin@example.com '<رمز>' --super    # مدیر کل سامانه (ساختن سازمان‌ها)؛ --admin = ادمین همگام‌سازی
node main.mjs keys                                      # کلید عمومی (anon) برای برنامه
node server.mjs                                         # یا MAIN_INIT=1 تا SQLها هنگام هر اجرا به‌روز شوند
```

**وصل کردن برنامه:** نشانی دروازه را این‌طور به برنامه بدهید:

- **روی هر دستگاه:** در «تنظیمات ← پایگاه اصلی (مشترک)» نشانی را وارد کنید. کلید عمومی خودکار پر می‌شود. سپس «پیوند راه‌اندازی دستگاه‌ها» را برای دستگاه‌های دیگر بفرستید.
- **برای همهٔ دستگاه‌ها یک‌جا:** اگر برنامه را خودتان منتشر می‌کنید، در `config.js` بنویسید:
  `mainDb: { url: 'https://db.example.com', anon: '<کلید>' }`

**نکته‌ها:**

- **کاربر پایگاه‌داده:** کاربر `MAIN_DB_URL` باید مالک جدول‌ها باشد. اگر ابرکاربر نیست، `init` عضویت در نقش‌های `anon`، `authenticated` و `service_role` را به او می‌دهد.
- **فایل‌ها:** فایل‌ها در جدول `storage.objects` (ستون bytea) ذخیره می‌شوند. سقف هر فایل `MAIN_MAX_FILE` است و پیش‌فرض آن ۵۰ مگابایت است. در nginx هم `client_max_body_size 60m` بگذارید.
- **ورود با گوگل:** این حالت ورود با گوگل ندارد.
- **ثبت‌نام آزاد:** به‌طور پیش‌فرض بسته است و با `MAIN_SIGNUP=1` باز می‌شود.
- **کلیدهای اختیاری:** `MAIN_ANON_KEY` و `MAIN_JWT_SECRET` را می‌توانید خودتان بدهید. اگر ندهید، از `GATEWAY_SECRET` ساخته می‌شوند، پس با تغییر `GATEWAY_SECRET` همهٔ نشست‌ها باطل و کلید عمومی عوض می‌شود.
- **Docker:** پوشهٔ SQLها را سوار کنید:
  `docker run -e GATEWAY_SECRET=… -e MAIN_DB_URL=… -e MAIN_INIT=1 -v $PWD/supabase:/app/sql:ro -p 8787:8787 <image>`
- **انتقال از Supabase:** کافی است داده‌های شِمای `public` را بیاورید، به‌علاوهٔ ستون‌های `id, email, encrypted_password, raw_app_meta_data, raw_user_meta_data` از `auth.users`. رمزها bcrypt هستند و همان رمزها کار می‌کنند. اگر فایل همگام‌سازی‌شده دارید، فایل‌های سطل `fb-files` را هم بیاورید.
- **سازمان‌هایی که پایگاه اختصاصی دارند:** دفتر سازمان‌ها و پورتال روی همین پایگاه اصلی است. پایگاه خود سازمان دست نمی‌خورد.
