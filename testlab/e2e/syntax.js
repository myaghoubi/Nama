// بررسی نحوی همهٔ اسکریپت‌های داخل index.html و فایل‌های JS برنامه (بدون مرورگر)
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const blocks=[...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type=["']?(?:application\/(?:ld\+)?json|text\/template))[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
blocks.forEach((b,i)=>{try{new vm.Script(b,{filename:`index.html#script${i}`});ok(true,`index.html script #${i} (${b.length} chars)`);}catch(e){ok(false,`index.html script #${i}: ${e.message}`);}});
// ماژول‌های برنامه (js/)، به ترتیب بارگذاری در index.html، و بررسی ترتیب/یکتایی نام‌های سراسری (tools/modcheck.mjs)
const mods=[...html.matchAll(/<script src="(js\/[^"]+\.js)"><\/script>/g)].map(m=>m[1]);
ok(mods.length>0,`${mods.length} ماژول js/ در index.html`);
for(const f of mods){try{new vm.Script(fs.readFileSync(path.join(ROOT,f),'utf8'),{filename:f});ok(true,f);}catch(e){ok(false,`${f}: ${e.message}`);}}
const sw=fs.existsSync(path.join(ROOT,'sw.js'))?fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'):'';
const inSw=f=>new RegExp(`["']\\./${f.replace(/[.]/g,'\\.')}["']`).test(sw);
const SRC=path.resolve(ROOT)===path.resolve(__dirname,'../..'); // در خروجی مبهم‌شده رشته‌ها رمز شده‌اند
if(SRC)ok(mods.every(inSw)&&inSw('css/app.css'),'همهٔ ماژول‌ها و css/app.css در فهرست کش سرویس‌ورکر (ASSETS) هستند');
if(path.resolve(ROOT)===path.resolve(__dirname,'../..'))import(path.join(__dirname,'../../tools/modcheck.mjs')).then(({modCheck})=>{const r=modCheck(ROOT);if(r.skipped){console.log('SKIP modcheck: '+r.skipped);return;}
  r.errors.forEach(e=>console.log('  '+e));ok(!r.errors.length,'ترتیب بارگذاری ماژول‌ها و یکتایی نام‌های سراسری (modcheck)');});
for(const f of ['icons.js','sw.js','version.js','i18n/en.js']){const p=path.join(ROOT,f);if(!fs.existsSync(p))continue;try{new vm.Script(fs.readFileSync(p,'utf8'),{filename:f});ok(true,f);}catch(e){ok(false,`${f}: ${e.message}`);}}
