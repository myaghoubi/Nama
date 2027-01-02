<div dir="rtl">

# راه‌اندازی روی ویندوز: PostgreSQL + دروازه + IIS (بدون Supabase و Docker)

نتیجه: برنامه روی `https://app.example.com` و دروازه روی `https://db.example.com`. فقط درگاه‌های ۸۰ و ۴۴۳ از بیرون باز باشند؛ ۵۴۳۲ و ۸۷۸۷ را باز نکنید. دستورها در **PowerShell با دسترسی Administrator** اجرا می‌شوند.

## ۱) نصب‌ها

- PostgreSQL (نصب‌کنندهٔ ویندوز): https://www.postgresql.org/download/windows/ — گذرواژهٔ کاربر `postgres` را یادداشت کنید؛ درگاه 5432.
- Node.js نسخهٔ LTS: https://nodejs.org
- کل پوشه‌های `gateway` و `supabase` مخزن را در `C:\nama\` کپی کنید.

## ۲) ساخت کاربر و پایگاه

فایل `C:\nama\setup.sql` (گذرواژه فقط حروف و عدد باشد تا در نشانی اتصال مشکلی پیش نیاید):

```sql
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role fbm login password 'PASSWORD';
grant anon, authenticated, service_role to fbm with admin option;
create database fbmain owner fbm;
```

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h 127.0.0.1 -v ON_ERROR_STOP=1 -f C:\nama\setup.sql
```

(عدد `17` را با نسخهٔ نصب‌شده عوض کنید.) سپس `setup.sql` را پاک کنید.

## ۳) تنظیم دروازه

```powershell
cd C:\nama\gateway
npm i pg mssql
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # برای GATEWAY_SECRET
notepad C:\nama\env.ps1
```

محتوای `env.ps1`:

```powershell
$env:GATEWAY_SECRET = '<رشتهٔ تصادفی بالا>'
$env:MAIN_DB_URL    = 'postgres://fbm:PASSWORD@127.0.0.1:5432/fbmain'
$env:SQL_DIR        = 'C:\nama\supabase'
$env:DATA_DIR       = 'C:\nama\data'
$env:PORT           = '8787'
$env:ALLOWED_DB_HOSTS = 'localhost'      # نشانی‌های مجاز SQL Server (با ویرگول)
```

```powershell
. C:\nama\env.ps1
node main.mjs init
node main.mjs user you@example.com 'گذرواژهٔ-قوی' --super --admin
node main.mjs keys          # کلید anon
node server.mjs             # آزمایش: http://127.0.0.1:8787/health سپس Ctrl+C
```

از `GATEWAY_SECRET` نسخهٔ امن نگه دارید؛ اگر عوض شود همهٔ نشست‌ها و کلید عمومی باطل می‌شوند.

## ۴) اجرای همیشگی

```powershell
Set-Content C:\nama\start.ps1 ". C:\nama\env.ps1; Set-Location C:\nama\gateway; node server.mjs *>> C:\nama\gateway.log"
icacls C:\nama /inheritance:r /grant "Administrators:(OI)(CI)F" "SYSTEM:(OI)(CI)F"
$a = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File C:\nama\start.ps1"
$t = New-ScheduledTaskTrigger -AtStartup
$s = New-ScheduledTaskSettingsSet -ExecutionTimeLimit 0 -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName NamaGateway -Action $a -Trigger $t -Settings $s -User SYSTEM -RunLevel Highest
Start-ScheduledTask NamaGateway
```

## ۵) HTTPS با IIS

1. دو افزونه را نصب کنید: **URL Rewrite** و **Application Request Routing** (از iis.net).
2. IIS Manager ← نام سرور ← Application Request Routing Cache ← Server Proxy Settings ← **Enable proxy** و **Response buffer threshold = 0** (برای پیام زندهٔ تغییرات).
3. سایت تازه با دامنهٔ `db.example.com` و پوشهٔ `C:\inetpub\nama-db` بسازید و این `web.config` را در آن بگذارید:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <modules><remove name="WebDAVModule" /></modules>
    <handlers><remove name="WebDAV" /></handlers>
    <security><requestFiltering><requestLimits maxAllowedContentLength="62914560" /></requestFiltering></security>
    <rewrite><rules>
      <rule name="gateway" stopProcessing="true">
        <match url="(.*)" />
        <action type="Rewrite" url="http://127.0.0.1:8787/{R:1}" />
      </rule>
    </rules></rewrite>
  </system.webServer>
</configuration>
```

4. گواهی رایگان: برنامهٔ win-acme (https://www.win-acme.com) را اجرا و هر دو سایت را انتخاب کنید.
5. آزمایش: `https://db.example.com/health`

## ۶) وصل کردن برنامه

1. `https://app.example.com` ← تنظیمات ← پایگاه اصلی: نشانی `https://db.example.com` (کلید خودکار پر می‌شود) ← «آزمایش اتصال».
2. «ساخت فایل config.js سرور» ← فایل دانلودشده را جای `config.js` سایت برنامه بگذارید.
3. در تنظیمات همگام‌سازی با همان ایمیل و گذرواژه وارد شوید.

## ۷) داده‌های سازمان روی SQL Server (اختیاری)

1. در SQL Server Configuration Manager پروتکل TCP/IP (درگاه 1433) و در تنظیمات سرور ورود «SQL Server and Windows Authentication» را روشن کنید.
2. پایگاه و کاربر محدود بسازید:

```sql
CREATE DATABASE namadata;
GO
CREATE LOGIN nama WITH PASSWORD = 'گذرواژهٔ-قوی';
GO
USE namadata;
CREATE USER nama FOR LOGIN nama;
ALTER ROLE db_owner ADD MEMBER nama;
```

3. در برنامه، محل پایگاه دادهٔ سازمان را «پایگاه شخصی (درگاه SQL)» از نوع SQL Server بگذارید: نشانی دروازه `https://db.example.com`، میزبان `localhost`، درگاه 1433. با گواهی خودامضا گزینهٔ اعتماد به گواهی سرور را روشن کنید.

## ۸) پشتیبان‌گیری

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -U postgres -h 127.0.0.1 -Fc -f C:\backup\fbmain.dump fbmain
```

پایگاه SQL Server و `C:\nama\env.ps1` و `C:\nama\data` را هم نگه دارید.

## به‌روزرسانی

پوشه‌های `gateway` و `supabase` را بازنویسی کنید، `. C:\nama\env.ps1; node main.mjs init` را اجرا و Task را دوباره راه بیندازید. `config.js` سایت برنامه را بازنویسی نکنید.

</div>
