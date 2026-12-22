// ساخت متن پیام کامیت برای انتشار در Nama، از روی ورودی نسخهٔ جاری در changelog.json
// استفاده: node tools/changelog-msg.mjs <version>   → مسیر یک فایل موقت حاوی پیام را چاپ می‌کند
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ver = process.argv[2];
const cl = JSON.parse(readFileSync('changelog.json', 'utf8'));
const e = cl.find(x => x.version === ver);

const title = `v${ver}`;
const lines = [];
if (e?.notes?.length) lines.push(...e.notes.map(n => `- ${n}`));
if (!lines.length) lines.push('(یادداشتی برای این نسخه در changelog.json ثبت نشده)');
lines.push('', 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>', 'Claude-Session: https://claude.ai/code/session_01D41KygAjaa9rS49MGi9TuN');

const msg = title + '\n\n' + lines.join('\n') + '\n';
const f = join(tmpdir(), `nama-commit-msg-${ver}-${process.pid}.txt`);
writeFileSync(f, msg);
console.log(f);
