#!/usr/bin/env node
/* اجرای همهٔ آزمون‌های end-to-end (Playwright) — هر فایل tests/e2e/*.js یک آزمون مستقل است که خطوط «PASS …»/«FAIL …» چاپ می‌کند
   و در صورت شکست exitCode=1 می‌گذارد. استفاده:
     node tests/run.mjs                 همه، روی سورس
     ROOT=dist-nama node tests/run.mjs  روی نسخهٔ مبهم‌شده
     node tests/run.mjs gtest udel      فقط این‌ها
   متغیرها: JOBS (هم‌زمانی، پیش‌فرض ۴)، SHOTS (پوشهٔ تصویرها، پیش‌فرض tmp)، LANG2=en، VW=390 (برای آزمون‌هایی که پشتیبانی می‌کنند). */
import {spawn} from 'node:child_process';import {readdirSync,mkdtempSync} from 'node:fs';import {join,dirname,resolve} from 'node:path';import {tmpdir} from 'node:os';import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),dir=join(here,'e2e');
const want=process.argv.slice(2);const files=readdirSync(dir).filter(f=>f.endsWith('.js')&&(!want.length||want.includes(f.replace(/\.js$/,'')))).sort();
const JOBS=+process.env.JOBS||4,TIMEOUT=+process.env.TEST_TIMEOUT||420000;
const env={...process.env,SHOTS:process.env.SHOTS||mkdtempSync(join(tmpdir(),'shots-'))};if(env.ROOT)env.ROOT=resolve(env.ROOT);
const results=[];let idx=0;const t0=Date.now();
function runOne(f){return new Promise(res=>{const st=Date.now();let out='';const p=spawn(process.execPath,[join(dir,f)],{env,stdio:['ignore','pipe','pipe']});
  const to=setTimeout(()=>{out+='\nFAIL timeout';p.kill('SIGKILL');},TIMEOUT);
  p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>out+=d);
  p.on('close',code=>{clearTimeout(to);const pass=(out.match(/^PASS /gm)||[]).length,fails=out.split('\n').filter(l=>/^FAIL /.test(l));
    const ok=code===0&&!fails.length&&pass>0;results.push({f,ok,pass,fails,code,ms:Date.now()-st,out});
    console.log(`${ok?'✓':'✗'} ${f.padEnd(16)} ${String(pass).padStart(3)} pass ${fails.length?fails.length+' fail':''} ${((Date.now()-st)/1000).toFixed(0)}s`);
    if(!ok){fails.forEach(l=>console.log('    '+l));if(!fails.length)console.log(out.split('\n').slice(-15).map(l=>'    '+l).join('\n'));}res();});});}
async function worker(){while(idx<files.length)await runOne(files[idx++]);}
await Promise.all(Array.from({length:Math.min(JOBS,files.length)},worker));
const bad=results.filter(r=>!r.ok);
console.log(`\n${results.length-bad.length}/${results.length} فایل آزمون موفق، ${results.reduce((a,r)=>a+r.pass,0)} بررسی — ${((Date.now()-t0)/1000).toFixed(0)} ثانیه. تصویرها: ${env.SHOTS}`);
process.exit(bad.length?1:0);
