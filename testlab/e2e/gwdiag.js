// دروازهٔ Node (روش ۲) — عیب‌یابی اتصال (1.89.0): وقتی نشانی دروازه به سرور دیگری می‌رسد (HTTP 405 از وب‌سرور/پراکسی/خودِ سایت برنامه)،
// درایور pg نصب نیست، یا دروازه اجرا نیست، برنامه پیش از آزمایش با GET /health علت دقیق را می‌گوید (نه فقط «HTTP 405»).
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);
  if(q.method!=='GET'&&q.method!=='HEAD'){r.writeHead(405,{'content-type':'text/html'});r.end('<html><body>405 Not Allowed</body></html>');return;} // مثل GitHub Pages / nginx ایستا
  if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404,{'content-type':'text/html'});r.end('<html>404</html>');}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
// وب‌سرور/پراکسی دیگری که POST را نمی‌پذیرد ولی CORS می‌دهد (مثل nginx بدون proxy_pass با add_header)
const web=http.createServer((q,r)=>{const H={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,x-key','content-type':'text/html'};
  if(q.method==='OPTIONS'){r.writeHead(204,H);r.end();return;}if(q.method==='POST'){r.writeHead(405,H);r.end('<html><center><h1>405 Not Allowed</h1></center><hr><center>nginx</center></html>');return;}
  r.writeHead(200,H);r.end('<html><title>Welcome to nginx!</title></html>');});
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{
 const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'gwdiag-'));
 const mkGw=async(withPg)=>{const d=path.join(TMP,withPg?'gw1':'gw0');fs.cpSync(path.join(SRC,'gateway'),d,{recursive:true});
   if(withPg)fs.cpSync(path.join(__dirname,'../support/fake_modules'),path.join(d,'node_modules'),{recursive:true});
   const {createGateway}=await import(path.join(d,'server.mjs'));const g=createGateway({GATEWAY_SECRET:'s',SUPABASE_URL:'http://127.0.0.1:9',SUPABASE_ANON_KEY:'k',DATA_DIR:path.join(d,'data')});return `http://127.0.0.1:${await listen(g)}`;};
 const appPort=await listen(app),base=`http://127.0.0.1:${appPort}`,webUrl=`http://127.0.0.1:${await listen(web)}`;
 const gwOk=await mkGw(true),gwNoPg=await mkGw(false);
 // ۰) خود دروازه: /health و ریشه JSON و درایورها
 const h1=await (await fetch(gwOk+'/health')).json(),h0=await (await fetch(gwNoPg+'/')).json();
 ok(h1.ok&&h1.gateway==='dbms-sql'&&h1.drivers.postgres===true&&h0.ok&&h0.drivers.postgres===false,'دروازه: /health و / پاسخ JSON با فهرست درایورهای نصب‌شده (pg: '+h1.drivers.postgres+' / '+h0.drivers.postgres+')');
 const r404=await fetch(gwOk+'/nope',{method:'POST'});ok(r404.status===404&&(await r404.json()).error,'دروازه هرگز 405 نمی‌دهد؛ مسیر ناشناخته ⇒ 404 با JSON');

 const b=await chromium.launch();const pg=await (await b.newContext()).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 await pg.goto(base+'/');await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 const probe=(u,t)=>pg.evaluate(async([u,t])=>{try{const j=await gwProbe(u,t);return {ok:true,j};}catch(e){return {ok:false,m:e.message};}},[u,t]);
 // ۱) نشانی وب‌سرور دیگر (nginx بدون proxy_pass)
 const p1=await probe(webUrl,'postgres');
 ok(!p1.ok&&/به دروازهٔ برنامه نمی‌رسد/.test(p1.m)&&/سرور وب دیگری/.test(p1.m)&&/8787|proxy_pass/.test(p1.m),'نشانی وب‌سرور دیگر: «به دروازهٔ برنامه نمی‌رسد … سرور وب دیگری … پورت 8787/proxy_pass»');
 // ۲) نشانی خودِ برنامه
 const p2=await probe(base,'postgres');
 ok(!p2.ok&&/همان نشانی خودِ برنامه/.test(p2.m),'نشانی خودِ برنامه به‌جای دروازه: پیام روشن');
 // ۳) دروازهٔ واقعی ولی بدون درایور pg
 const p3=await probe(gwNoPg,'postgres');
 ok(!p3.ok&&/npm i pg/.test(p3.m),'دروازه بدون درایور pg: «npm i pg»');
 // ۴) دروازهٔ درست
 const p4=await probe(gwOk,'postgres');ok(p4.ok&&p4.j.drivers.postgres,'دروازهٔ درست با درایور pg: بررسی می‌گذرد');
 // ۵) دروازه اجرا نیست
 const p5=await probe('http://127.0.0.1:9','postgres');ok(!p5.ok&&/gateway listening on :8787|اجرا نیست/.test(p5.m),'دروازه اجرا نیست: راهنمای /health و پیام کنسول');
 // ۶) jpost (اجرای SQL پس از نصب) وقتی پراکسی 405 می‌دهد: دیگر فقط «HTTP 405» نیست
 const j6=await pg.evaluate(async u=>{try{await jpost(u+'/sql',{'X-Key':'k'},{instance:'i',sql:'SELECT 1',params:[]});return '';}catch(e){return e.message;}},webUrl);
 ok(/HTTP 405/.test(j6)&&/proxy_pass|خود دروازه/.test(j6)&&j6.length>40,'اجرای SQL از پشت پراکسیِ 405: توضیح علت به‌جای «HTTP 405» خالی');
 // ۷) صفحهٔ «راه‌اندازی پایگاه‌داده»: «آزمایش اتصال» با نشانی نادرست پیش از ورود هم علت را می‌گوید
 await pg.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/setup';});await pg.waitForTimeout(600);
 await pg.evaluate(u=>{const s=[...document.querySelectorAll('#app select')].find(x=>[...x.options].some(o=>o.value==='gateway'));s.value='gateway';s.dispatchEvent(new Event('change'));
   const i=[...document.querySelectorAll('#app input')].find(x=>x.placeholder==='https://gw.example.com');i.value=u;i.dispatchEvent(new Event('input'));
   const t=[...document.querySelectorAll('#app select')].find(x=>[...x.options].some(o=>o.value==='postgres'));t.value='postgres';t.dispatchEvent(new Event('change'));
   const hh=[...document.querySelectorAll('#app input')].find(x=>/آدرس سرور پایگاه/.test(x.placeholder||''));hh.value='db.local';hh.dispatchEvent(new Event('input'));},webUrl);
 await pg.evaluate(()=>[...document.querySelectorAll('#app button')].find(x=>/آزمایش اتصال/.test(x.textContent)).click());await pg.waitForTimeout(800);
 const out=await pg.evaluate(()=>[...document.querySelectorAll('#app .note')].map(n=>n.textContent).find(t=>/✗|✓/.test(t))||'');
 ok(/✗/.test(out)&&/به دروازهٔ برنامه نمی‌رسد/.test(out),'صفحهٔ راه‌اندازی: «آزمایش اتصال» با نشانی nginx ⇒ «به دروازهٔ برنامه نمی‌رسد»');
 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await b.close();app.close();web.close();fs.rmSync(TMP,{recursive:true,force:true});process.exit(process.exitCode||0);
})().catch(e=>{console.error(e);process.exit(1);});
