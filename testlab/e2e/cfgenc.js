// تنظیم رمزشدهٔ پایگاه اصلی در config.js: ساخت فایل، دروازهٔ گذرواژه، یادسپاری روی دستگاه و حالت بدون گذرواژه
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
let CONFIG=null;
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';
  if(p==='/config.js'&&CONFIG){r.writeHead(200,{'content-type':'text/javascript'});r.end(CONFIG);return;}
  fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{
  await new Promise(r=>app.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${app.address().port}/`;
  const b=await chromium.launch(),errs=[],hits=[];
  const open=async()=>{const ctx=await b.newContext({serviceWorkers:'block'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));
    p.on('request',q=>{if(!q.url().startsWith(base))hits.push(q.url());});await p.route(u=>!String(u).startsWith(base),r=>r.abort());await p.goto(base);return p;};
  const ready=p=>p.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY&&typeof MAIN_DB!=='undefined'&&MAIN_DB.src!=='locked',null,{timeout:20000});
  const p0=await open();await ready(p0);
  const O={url:'https://db.example.test',anon:'test-anon-key'};
  const [sealed,plain]=await p0.evaluate(async o=>[await cfgFileText(o,'secret-pass-1'),await cfgFileText(o,'')],O);
  ok(!sealed.includes('db.example.test')&&!sealed.includes('test-anon-key')&&/"enc": "1\.p\./.test(sealed)&&/"enc": "1\.n\./.test(plain)&&!plain.includes('db.example.test'),'فایل ساخته‌شده نشانی و کلید خوانا ندارد');
  CONFIG=sealed;hits.length=0;
  const p=await open();await p.waitForSelector('.cfg-gate .cfg-pass');
  await p.fill('.cfg-pass','wrong-pass');await p.click('.cfg-open');await p.waitForFunction(()=>document.querySelector('.cfg-msg').textContent.length>0);
  ok(await p.evaluate(()=>MAIN_DB.src==='locked'&&!localStorage.getItem('fbo.cfg')),'گذرواژهٔ نادرست پذیرفته نمی‌شود');
  ok(!hits.some(u=>u.includes('supabase.co')),'پیش از بازگشایی چیزی به پایگاه پیش‌فرض فرستاده نمی‌شود');
  await p.evaluate(()=>DB.set('supabase',{url:'https://old.example.test',base:{'forms/x':'1'},lastPull:'2020',on:true}));
  await p.fill('.cfg-pass','secret-pass-1');await p.click('.cfg-open');await ready(p);
  const d=await p.evaluate(()=>({u:SB_DEFAULT.url,a:SB_DEFAULT.anon,s:mainDbSource()}));
  ok(d.u===O.url&&d.a===O.anon&&d.s==='config','گذرواژهٔ درست: برنامه به پایگاه config.js وصل می‌شود');
  ok(await p.evaluate(u=>{const c=sbCfg();return c.url===u&&!c.base&&!c.lastPull&&c.on;},O.url),'با عوض شدن سرور، وضعیت همگام‌سازی سرور پیشین کنار می‌رود تا داده‌ها دوباره فرستاده شوند');
  await p.reload();await ready(p);ok(!(await p.$('.cfg-gate')),'بار بعد گذرواژه پرسیده نمی‌شود');
  CONFIG=plain;const p2=await open();await ready(p2);
  ok(await p2.evaluate(u=>SB_DEFAULT.url===u&&!document.querySelector('.cfg-gate'),O.url),'حالت بدون گذرواژه خودکار باز می‌شود');
  CONFIG=`self.FB_CONFIG={mainDb:{url:'${O.url}',anon:'${O.anon}'},hub:null};`;const p3=await open();await ready(p3);
  ok(await p3.evaluate(u=>{DB.set('supabase',{url:SB_BUILTIN.url,base:{'forms/x':'1'},lastPull:'2020'});const c=sbCfg();return mainDbSource()==='config'&&c.url===u&&!c.base&&!c.lastPull;},O.url),'config.js ساده: بدون هیچ تنظیمی پیش‌فرض است و وضعیت مانده از پیش‌فرض برنامه کنار می‌رود');
  ok(!errs.length,'بدون خطای صفحه '+errs.join(' | '));
  await b.close();app.close();
})();
