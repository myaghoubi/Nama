// 1.118.0: سازمان اصلی در فهرست «تغییر سازمان» دستگاهِ عضوشده با لینک ماندگار دیده نمی‌شود؛ رنگ گزینهٔ زیر نشانگر در فهرست‌های کشویی
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');let INV=undefined;
const org=o=>({id:o,name:o==='acme'?'آکمه':'بتا',status:'active',db:{kind:'supabase',url:'https://own.supabase.co',anon:'k'}});
const RPC={fb_org_enroll_inv:a=>({device:'00000000-0000-4000-8000-000000000001',token:'t'+a.o,admin:false,org:org(a.o)}),fb_org_enroll:a=>({device:'00000000-0000-4000-8000-000000000002',token:'t'+a.o,admin:false,org:org(a.o)}),
  fb_org_resolve:a=>({org:org(a.tok.slice(1)),...(INV===undefined?{}:{inv:INV})})};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let body='';q.on('data',d=>body+=d);q.on('end',()=>{const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/),J=(c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o));};
  if(m)return RPC[m[1]]?J(200,RPC[m[1]](JSON.parse(body||'{}'))):J(404,{code:'PGRST202',message:'none'});if(/^\/(rest|auth)\//.test(u.pathname))return J(404,{});
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`,b=await chromium.launch(),errs=[];
 const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(400);};
 const dev=async()=>{const cx=await b.newContext({viewport:{width:1100,height:800}});await cx.addInitScript(u=>{try{localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:'k'}));localStorage.setItem('fb.sample','1');}catch{}},base);await cx.route(/supabase\.co|googleapis/,r=>r.abort());const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(base+'/');await boot(pg);return pg;};
 const INVL=o=>`#/join?o=${o}&i=11111111-2222-4333-8444-555555555555&s=${'b'.repeat(64)}`,QRL=o=>`#/join?o=${o}&t=${Math.floor(Date.now()/1000)}&s=${'b'.repeat(64)}`;
 const join=async(pg,l)=>{await pg.evaluate(h=>{location.hash=h;},l);await pg.waitForSelector('.login .btn.primary');await pg.waitForTimeout(300);await pg.locator('.login button.primary:has-text("عضویت این دستگاه")').click();await pg.waitForTimeout(1500);await boot(pg);await pg.waitForSelector('.org-bar select');};
 const opts=pg=>pg.$$eval('.org-bar select option',a=>a.map(x=>x.value));
 const A=await dev();await join(A,INVL('acme'));let o=await opts(A);ok(o.join()==='acme','لینک ماندگار: فقط سازمان خودش در فهرست: '+JSON.stringify(o));
 await join(A,INVL('beta'));o=await opts(A);ok(o.join()==='acme,beta','دو سازمان؛ هنوز بدون سازمان اصلی');
 // رنگ گزینهٔ زیر نشانگر
 await A.click('.org-bar select');await A.waitForSelector('.selq-opt');const op=A.locator('.selq-opt');
 const bg=i=>op.nth(i).evaluate(e=>getComputedStyle(e).backgroundColor);
 await op.nth(0).hover();const h0=await bg(0),n1=await bg(1);await op.nth(1).hover();const h1=await bg(1),n0=await bg(0);
 ok(h0!==n1&&h1===h0&&n0===n1&&await A.locator('.selq-opt.act').count()===1,`رنگ با نشانگر جابه‌جا می‌شود (${h0} / ${n1})`);
 if(process.env.SHOT)await A.screenshot({path:process.env.SHOT+'/hover.png'});
 await A.keyboard.press('ArrowUp');ok(await op.nth(0).evaluate(e=>e.classList.contains('act')),'صفحه‌کلید از همان گزینه ادامه می‌دهد');await A.keyboard.press('Escape');
 // راه برگشت
 await A.goto(base+'/?org=main');await A.waitForTimeout(1200);await boot(A);ok(await A.evaluate(()=>ORG_ID==='')&&!/org=main/.test(A.url()),'?org=main ⇒ سازمان اصلی');
 {const q=await A.$('.org-bar select');o=q?await A.$$eval('.org-bar select option',a=>a.map(x=>x.disabled)):null;ok(o&&o.length===3&&o[0],'در سازمان اصلی: گزینهٔ «انتخاب سازمان» غیرفعال');}
 // بارکد چرخان: سازمان اصلی می‌ماند؛ پاسخ سرور (inv) آن را پنهان می‌کند
 const B=await dev();await join(B,QRL('acme'));ok((await opts(B)).join()===',acme','بارکد چرخان: سازمان اصلی در فهرست هست');
 INV=true;await B.reload();await boot(B);await B.waitForTimeout(800);ok((await opts(B)).join()==='acme','دستگاه‌های پیشین: پاسخ سرور inv فهرست را اصلاح می‌کند');INV=undefined;
 // دستگاهی که در سازمان اصلی واردش شده‌اند
 const C=await dev();await C.evaluate(()=>{DB.set('users',[{id:'u1',username:'a',name:'a',hash:'x',active:true}]);setSession('u1',true);});await join(C,INVL('acme'));ok((await opts(C)).join()===',acme','دستگاهی که سازمان اصلی‌اش استفاده شده: گزینه می‌ماند');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2).join(' | '));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
