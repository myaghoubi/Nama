# Cloudflare Worker برای SQL (روش ۴)
PostgreSQL / MySQL از راه Hyperdrive: `npm i pg mysql2` ، `npx wrangler hyperdrive create …` ، id را در `wrangler.toml` بگذارید ، `npx wrangler secret put TOKEN` ، `npx wrangler deploy`. این Worker با پایگاه واقعی آزمایش نشده است.


از 1.128.0 فقط دستورهای خود برنامه پذیرفته می‌شود (نگهبان SQL). در `[vars]` مقدار `SQL_GUARD = "warn"` فقط هشدار می‌دهد و `"off"` آن را خاموش می‌کند. بخش نگهبان در `worker.js` از `gateway/sqlguard.mjs` ساخته می‌شود (`node tools/botbuild.mjs`).
