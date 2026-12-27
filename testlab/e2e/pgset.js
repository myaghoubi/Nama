// زبانهٔ «تنظیمات» پورتال: PWA و کش، بستن، نشانی اصلی، عنوان/نماد، عرض، اطلاعیه (1.153.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||require('os').tmpdir();let hits=0,PUB=[];
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';if(p==='/css/app.css')hits++;fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'cache-control':'no-cache','content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}/`,b=await chromium.launch(),errs=[];
 const ctx=async sw=>{const cx=await b.newContext({viewport:{width:1400,height:1000},serviceWorkers:sw?'allow':'block'});await cx.route(/googleapis|gstatic/,r=>r.abort());await cx.route(/supabase\.co/,r=>/fb_portal_get/.test(r.request().url())?r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(PUB)}):r.abort());
   const pg=await cx.newPage();pg.setDefaultTimeout(15000);pg.on('pageerror',e=>errs.push(String(e.stack||e)));return pg;};
 const rd=pg=>pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 const A=await ctx(false),J=(f,a)=>A.evaluate(f,a),W=n=>A.waitForTimeout(n);await A.goto(base);await rd(A);
 await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});const T=(id,text)=>({id,t:'text',text});DB.set('portal',[{id:'h',title:'خانه',home:true,blocks:[T('a','متن محرمانهٔ صفحه '+'سطر تازه '.repeat(9000))],layout:[{t:'f',id:'a'}]},{id:'p2',title:'دوم',blocks:[T('b','دو')],layout:[{t:'f',id:'b'}]}]);location.hash='#/portal';});await A.reload();await rd(A);await W(500);
 ok(await A.locator('.pg-admtabs [role=tab]').count()===3,'third tab');await A.click('[data-tab=set]');
 for(const k of ['nopwa','noidx','top'])await A.click(`[data-set=${k}]`);
 await A.fill('[data-set=title]','پورتال گلستان');await A.press('[data-set=title]','Tab');await A.selectOption('[data-set=width]','1280');await A.click('[data-set=note]');await A.fill('[data-set=noteText]','تمدید شد');await A.press('[data-set=noteText]','Tab');await A.selectOption('[data-set=noteTone]','warn');
 let r=await J(()=>pgSet());ok(r.nopwa&&r.noidx&&r.top&&r.title==='پورتال گلستان'&&r.width==='1280'&&r.note.on&&r.note.text==='تمدید شد'&&r.note.tone==='warn','settings saved',r);await A.screenshot({path:SH+'/pgset.png',fullPage:true});
 r=await J(()=>{portalSave(portalPages().map(p=>({...p})));const a=[portalPages().length,pgReal().length,!!pgSet().nopwa,sbLocal().has('portal/__set')];portalSave(portalPages().slice(0,2));return a.concat(!!pgSet().title);});ok(r.join()==='2,2,true,true,true','not a page; survives page saves; synced',r);
 // نمای محلی
 await J(()=>{location.hash='#/site';});await W(500);
 const st=()=>J(()=>({t:document.title,man:!!document.querySelector('link[rel=manifest]'),rob:(document.querySelector('meta[name=robots]')||{}).content||'',w:getComputedStyle(document.querySelector('.pg-pub')||document.body).maxWidth,note:(document.querySelector('.pg-note')||{}).textContent||''}));
 r=await st();ok(r.t==='پورتال گلستان'&&!r.man&&/noindex/.test(r.rob)&&r.w==='1280px'&&/تمدید/.test(r.note),'public view: title, no manifest, noindex, width, notice',r);
 ok(await A.locator('.pg-topbtn').isHidden(),'top button hidden at the top');await J(()=>{scrollTo(0,1500);document.body.scrollTo(0,1500);});await W(300);ok(await A.locator('.pg-topbtn').isVisible(),'and shown after scrolling');await A.screenshot({path:SH+'/pgset-pub.png'});await A.click('.pg-topbtn');await W(900);ok(await J(()=>document.body.scrollTop+scrollY)<50,'goes to the top');
 await A.click('.pg-note .icon-btn');await J(()=>{location.hash='#/site/p2';});await W(400);r=await st();ok(r.t==='دوم – پورتال گلستان'&&!r.note,'inner page title; dismissed notice stays away',r);
 await J(()=>{location.hash='#/forms';});await W(400);r=await st();ok(r.man&&!r.rob&&r.t!=='پورتال گلستان','app pages are back to normal',r);
 // بستن و انتشار
 r=await J(async()=>{const a=await pgSnapPages(portalPages());pgSetSave({off:true,offMsg:'در دست تعمیر'});const c=await pgSnapPages(portalPages());pgSetSave({off:false});return {a:a.length,s:a.find(p=>p.id==='__pub').set.title,c:JSON.stringify(c)};});ok(r.a===3&&r.s==='پورتال گلستان'&&!/محرمانه/.test(r.c)&&/در دست تعمیر/.test(r.c),'published copy carries the settings; a closed portal publishes no content',{a:r.a,c:r.c.slice(0,300)});
 const open=await J(()=>pgSnapPages(portalPages()).then(x=>JSON.parse(JSON.stringify(x)))),closed=await J(async()=>{pgSetSave({off:true});const c=await pgSnapPages(portalPages());return JSON.parse(JSON.stringify(c));});
 await J(()=>{location.hash='#/site';});await W(400);ok(await A.locator('.pg-closednote').count()===1&&await A.locator('.pg-page').count()===1,'the admin still sees a closed portal');
 // نشانی اصلی
 r=await J(()=>{DB.set('auth',{on:true});DB.set('users',[{id:'u',name:'م',username:'m',active:true,roles:[],hash:'x'}]);setSession&&setSession('',false);return !!currentUser();});await J(()=>{location.hash='#/';route();});await W(300);ok(!r&&await A.locator('.pg-closed').count()===1,'signed-out visitor at the main address sees the closed message',r);
 await J(()=>{pgSetSave({off:false,noRoot:true});route();});await W(300);ok(await A.locator('.login').count()>0&&await A.locator('.pg-page').count()===0,'main address can stay the sign-in page');
 // بازدیدکننده با Service Worker واقعی
 const V=await ctx(true),sw=()=>V.evaluate(async()=>({reg:!!(await navigator.serviceWorker.getRegistration()),ctl:!!navigator.serviceWorker.controller,n:(await caches.keys()).length}));
 const strip=(L,k)=>L.map(p=>p.id==='__pub'?{...p,set:k}:p);PUB=open;await V.goto(base+'#/gu');await rd(V);await V.waitForSelector('.pg-page');await V.waitForTimeout(1500);r=await sw();ok(!r.reg&&!r.n&&await V.title()==='پورتال گلستان','PWA off: nothing is installed or cached for a visitor',r);
 PUB=strip(open,{});await V.reload();await rd(V);await V.waitForSelector('.pg-page');await V.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:60000});r=await sw();ok(r.reg&&r.n===1,'PWA on: installed as before',r);
 PUB=open;await V.reload();await rd(V);await V.waitForTimeout(3500);await V.waitForSelector('.pg-page');r=await sw();ok(!r.reg&&!r.ctl&&!r.n,'turning it off later removes the worker and cache from the visitor\'s browser',r);
 const h0=hits;await V.reload();await rd(V);await V.waitForSelector('.pg-page');ok(hits>h0,'files come from the server');
 PUB=closed;await V.reload();await rd(V);await V.waitForSelector('.pg-closed');ok(/در دست تعمیر/.test(await V.textContent('.pg-closed')),'closed portal message for visitors');await V.screenshot({path:SH+'/pgset-closed.png'});
 // دستگاه کارمند: کش برنامه می‌ماند
 const E=await ctx(true);PUB=open;await E.goto(base);await rd(E);await E.evaluate(()=>{localStorage.setItem('fb.sample','1');Store.forms=[{id:'mine',title:'کار',fields:[]}];});await E.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:60000});await E.evaluate(()=>{location.hash='#/gu';});await E.waitForSelector('.pg-page');await E.waitForTimeout(1000);
 r=await E.evaluate(async()=>[!!(await navigator.serviceWorker.getRegistration()),(await caches.keys()).length,!!document.querySelector('link[rel=manifest]')]);ok(r.join()==='true,1,false','a staff browser keeps the app cache; only the install offer goes',r);
 ok(!errs.length,'no page errors '+errs.join('|').slice(0,600));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
