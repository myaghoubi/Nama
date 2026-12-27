// 1.104.0: حالت «بدون ذخیرهٔ محلی» — داده‌ها فقط در حافظهٔ صفحه، خواندن از سرور هنگام شروع، نوشتن بی‌درنگ روی سرور؛ تنظیم از نوار آدرس و تنظیمات
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const DB=new Map();let failGet=false,delPosts=0,posts=0;
const iso=()=>new Date().toISOString();
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){if(failGet){r.writeHead(503,{'content-type':'application/json'});return r.end('{"message":"down"}');}
      const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),lim=+u.searchParams.get('limit')||1000,off=+u.searchParams.get('offset')||0;
      const rows=[...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>a.updated_at<b.updated_at?-1:a.updated_at>b.updated_at?1:(a.coll+a.id<b.coll+b.id?-1:1)).slice(off,off+lim);
      r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',()=>{posts++;const now=iso();JSON.parse(body).forEach(x=>{if(x.deleted)delPosts++;DB.set(x.coll+'/'+x.id,{...x,updated_at:now});});r.writeHead(201);r.end();});return;}
  if(u.pathname.startsWith('/rest/v1/')||u.pathname.startsWith('/storage/')||u.pathname.startsWith('/auth/')){r.writeHead(404,{'content-type':'application/json'});return r.end('[]');}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const live=()=>[...DB.values()].filter(x=>!x.deleted);
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();
 const errs=[];
 // دستگاه: پیکربندی همگام‌سازی (نشست ساختگی) و در صورت نیاز نصب نمونه
 const dev=async(sample,ctx)=>{ctx=ctx||await b.newContext({serviceWorkers:'block'});await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(([u,s])=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});if(s)installSample();
     sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},[base,sample]);return {pg,ctx};};
 const idle=pg=>pg.evaluate(async()=>{for(let i=0;i<80&&(sbBusy||document.getElementById('srv-boot'));i++){await new Promise(r=>setTimeout(r,100));if(sbBusy)await sbBusy.catch(()=>{});}});
 const persisted=pg=>pg.evaluate(async()=>{const ls=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(SRV_DATA.test(k))ls.push(k);}
   const idb=await new Promise(res=>{const q=indexedDB.open('fbdata',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>{const t=q.result.transaction('kv','readonly').objectStore('kv').getAllKeys();t.onsuccess=()=>res(t.result.filter(k=>SRV_DATA.test(k)));t.onerror=()=>res(['?']);};q.onerror=()=>res(['?']);});
   return [...ls,...idb];});
 // ۱) دستگاه A (عادی) داده را روی سرور می‌گذارد
 const A=await dev(true);await A.pg.reload();await A.pg.waitForFunction(()=>KV_READY);await A.pg.evaluate(()=>sbSync({why:'manual'}));await idle(A.pg);
 const nSrv=live().length;ok(nSrv>40,'device A (local mode) pushed its data to the server ('+nSrv+' rows)');
 // ۲) دستگاه B با ?storage=server
 const B=await dev(false);
 await B.pg.goto(base+'/?storage=server#/forms');await B.pg.waitForFunction(()=>KV_READY);
  await idle(B.pg);await B.pg.waitForTimeout(400);
 const sawOverlay=await B.pg.evaluate(()=>sbHist().some(h=>h.why==='boot'&&h.ok));
 const st=await B.pg.evaluate(()=>({mode:SRV_MODE,url:location.search,forms:Store.forms.length,store:localStorage.getItem('fbx.store'),chip:(document.querySelector('.net-chip')||{}).textContent||''}));
 const nForms=[...DB.keys()].filter(k=>k.startsWith('forms/')).length;
 ok(st.mode&&st.store==='server'&&!/storage/.test(st.url),'?storage=server switches the device and is removed from the address');
 ok(sawOverlay&&st.forms===nForms,`boot reads everything from the server first (${st.forms} forms of ${nForms})`);
 ok((await persisted(B.pg)).length===0,'no data key in localStorage or IndexedDB');
 ok(/روی سرور/.test(st.chip),'status chip shows server-only mode ('+st.chip.trim()+')');
 await B.pg.screenshot({path:SHOTS+'/srvmode-forms.png'});
 // ۳) نوشتن بی‌درنگ
 const p0=posts;const fid=await B.pg.evaluate(()=>{const f=Store.forms[0];const R=Store.records;(R[f.id]=R[f.id]||[]).push({id:'srv_rec1',createdAt:Date.now(),data:{}});Store.records=R;return f.id;});
 const t0=Date.now();while(!DB.has('records/'+fid+'/srv_rec1')&&Date.now()-t0<4000)await B.pg.waitForTimeout(100);
 ok(DB.has('records/'+fid+'/srv_rec1')&&Date.now()-t0<2500,`a change is written to the server immediately (${Date.now()-t0}ms)`);
 await idle(B.pg);ok((await persisted(B.pg)).length===0,'still nothing persisted after writing');
 // ۴) بارگذاری دوباره: همه از سرور
 await B.pg.reload();await B.pg.waitForFunction(()=>KV_READY);await idle(B.pg);
 ok(await B.pg.evaluate(f=>SRV_MODE&&(Store.records[f]||[]).some(r=>r.id==='srv_rec1'),fid),'after reload the data comes back from the server');
 // فایل‌ها در حالت سرور: فقط در حافظه
 const fm=await B.pg.evaluate(async()=>{await FS.put({id:'f_mem1',name:'a.txt',type:'text/plain',size:1,blob:new Blob(['x'])});const g=await FS.get('f_mem1');const ik=await FS.idbKeys();return {got:!!(g&&g.blob),idb:ik.includes('f_mem1'),keys:(await FS.keys()).includes('f_mem1')};});
 ok(fm.got&&fm.keys&&!fm.idb,'files in server mode are kept in memory only (not in IndexedDB)');
 await idle(B.pg); // همگام‌سازیِ در جریان lastSync را پس از صفر کردن دوباره پر نکند
 // ۵) دریافت تازه با رفتن به صفحهٔ دیگر
 DB.set('domains/d_srv_new',{coll:'domains',id:'d_srv_new',data:{id:'d_srv_new',name:'دامنهٔ تازه از سرور',items:[]},deleted:false,updated_at:iso()});
 await B.pg.evaluate(()=>{sbSet({lastSync:0});location.hash='#/domains';});
 const t1=Date.now();let got=false;while(!got&&Date.now()-t1<5000){await B.pg.waitForTimeout(150);got=await B.pg.evaluate(()=>DB.get('domains',[]).some(d=>d.id==='d_srv_new'));}
 ok(got,'navigating to a page pulls the latest server data');
 // ۶) دو تب هم‌زمان: وضعیت همگام‌سازی جدا ⇒ بدون حذف نادرست
 const del0=delPosts;const B2=await B.ctx.newPage();B2.on('pageerror',e=>errs.push(String(e)));await B2.goto(base+'/#/forms');await B2.waitForFunction(()=>KV_READY);await idle(B2);
 DB.set('domains/d_srv_2',{coll:'domains',id:'d_srv_2',data:{id:'d_srv_2',name:'دوم',items:[]},deleted:false,updated_at:iso()});
 await B2.evaluate(()=>sbSync({why:'manual'}));
 await B.pg.evaluate(f=>{const R=Store.records;(R[f]=R[f]||[]).push({id:'srv_rec2',createdAt:Date.now(),data:{}});Store.records=R;},fid);
 await B.pg.waitForTimeout(1500);await idle(B.pg);await B2.evaluate(()=>sbSync({why:'manual'}));await idle(B2);
 ok(delPosts===del0&&DB.has('records/'+fid+'/srv_rec2')&&live().length>=nSrv+3,'two tabs in server mode: no wrong deletions (sync state is per tab)');
 await B2.close();
 // ۷) سرور در دسترس نیست هنگام شروع ⇒ پیام و «تلاش دوباره»
 failGet=true;await B.pg.reload();await B.pg.waitForSelector('#srv-boot .srv-retry',{timeout:8000}).catch(()=>{});
 const errUi=await B.pg.evaluate(()=>{const o=document.getElementById('srv-boot');return o?{t:o.textContent,n:o.querySelectorAll('button').length}:null;});
 ok(errUi&&/ناموفق/.test(errUi.t)&&errUi.n===3,'server down at start: message with retry / back to local / continue');
 await B.pg.screenshot({path:SHOTS+'/srvmode-down.png'});
 failGet=false;await B.pg.click('#srv-boot .srv-retry');await idle(B.pg);
 ok(await B.pg.evaluate(()=>!document.getElementById('srv-boot')&&Store.forms.length>0),'retry loads the data once the server is back');
 // ۸) دادهٔ جامانده: دستگاه C با تغییر ارسال‌نشده ⇒ ?storage=server ⇒ اول ارسال، سپس پاک شدن از مرورگر
 const C=await dev(false);await C.pg.reload();await C.pg.waitForFunction(()=>KV_READY);await C.pg.evaluate(()=>sbSync({why:'manual'}));await idle(C.pg);
 await C.pg.evaluate(()=>{sbApplying=true;const d=DB.get('domains',[]);d.push({id:'d_left',name:'جامانده',items:[]});DB.set('domains',d);sbApplying=false;});
 ok(!DB.has('domains/d_left'),'(C has an unsent local change)');
 await C.pg.goto(base+'/?storage=server#/domains');await C.pg.waitForFunction(()=>KV_READY);await idle(C.pg);await C.pg.waitForTimeout(500);
 ok(DB.has('domains/d_left')&&(await persisted(C.pg)).length===0,'switching with leftover local data: it is sent first, then removed from the browser');
 // ۹) بازگشت به محلی از تنظیمات (دادهٔ حافظه نوشته می‌شود؛ هیچ حذفی روی سرور)
 await C.pg.evaluate(()=>{location.hash='#/settings';});await C.pg.waitForSelector('.srv-card');
 const card=await C.pg.evaluate(()=>{const c=document.querySelector('.srv-card');return {n:c.querySelectorAll('input[name=srv-mode]').length,checked:c.querySelector('input:checked').value,link:/storage=server/.test(c.textContent)};});
 ok(card.n===2&&card.checked==='server'&&card.link,'settings: «ذخیره‌سازی داده‌ها» card with both modes and the address option');
 await C.pg.screenshot({path:SHOTS+'/srvmode-settings.png'});
 const del1=delPosts,nLive=live().length;
 await Promise.all([C.pg.waitForNavigation(),C.pg.click('.srv-card input[value=local]')]);await C.pg.waitForFunction(()=>KV_READY);await idle(C.pg);
 const back=await C.pg.evaluate(()=>({mode:SRV_MODE,doms:DB.get('domains',[]).length}));
 ok(!back.mode&&back.doms>0&&(await persisted(C.pg)).length>0,'settings → local: reload in normal mode with data stored in the browser again');
 await C.pg.evaluate(()=>sbSync({why:'manual'}));await idle(C.pg);
 ok(delPosts===del1&&live().length>=nLive,'no deletions sent after returning to local mode');
 // ۱۰) بازگشت با ?storage=local از حالت سرور (حافظه از دست رفته): دریافت کامل از سرور بدون حذف
 const del2=delPosts;await B.pg.goto(base+'/?storage=local#/forms');await B.pg.waitForFunction(()=>KV_READY);await idle(B.pg);await B.pg.evaluate(()=>sbSync({why:'manual'}));await idle(B.pg);
 ok(await B.pg.evaluate(()=>!SRV_MODE&&Store.forms.length>0)&&delPosts===del2,'?storage=local: back to normal, full download, no deletions');
 // ۱۱) حالت سرور بدون اتصال: هشدار در نوار وضعیت
 const D=await b.newContext({serviceWorkers:'block'});await D.route('**/fonts.googleapis.com/**',r=>r.abort());const dp=await D.newPage();dp.on('pageerror',e=>errs.push(String(e)));
 await dp.goto(base+'/');await dp.waitForFunction(()=>KV_READY);await dp.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});
 await dp.goto(base+'/?storage=server#/forms');await dp.waitForFunction(()=>KV_READY);await dp.waitForTimeout(1200);
 ok(/وصل نیستید/.test(await dp.evaluate(()=>(document.querySelector('.net-chip')||{}).textContent||'')),'server mode without a server connection is shown in the status chip');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
