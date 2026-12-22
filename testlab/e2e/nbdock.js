// 1.108.0: گزینهٔ «داک شدن» نوار پیمایش پورتال — فقط وقتی با اسکرول از دید بیرون برود به بالای صفحه می‌چسبد؛ وگرنه سر جای خودش
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();
 for(const W of [1200,390]){
 const ctx=await b.newContext({viewport:{width:W,height:700}});await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 const mk=sticky=>pg.evaluate(st=>{const p=portalNewPage('خانه',true);const nb={id:'nb',t:'navbar',brand:'سازمان',look:'primary',items:[{label:'خانه',kind:'page',pageId:p.id}]};if(st)nb.sticky=true;
   p.blocks=[{id:'t0',t:'text',text:'بالا\n'.repeat(6)},nb,{id:'t1',t:'text',text:'محتوا\n'.repeat(120)}];
   p.layout=[{t:'f',id:'t0'},{t:'row',cols:[{w:12,items:[{t:'f',id:'nb'}]}]},{t:'f',id:'t1'}];DB.set('portal',[p]);return p.id;},sticky);
 const st=()=>pg.evaluate(()=>{const n=document.querySelector('.pg-navbar'),w=n.closest('.pg-nb-dock'),r=n.getBoundingClientRect(),sc=document.scrollingElement.scrollTop||document.body.scrollTop;
   return {docked:n.classList.contains('pg-nb-docked'),top:Math.round(r.top),w:Math.round(r.width),ww:w?Math.round(w.getBoundingClientRect().width):0,wh:w?Math.round(w.getBoundingClientRect().height):0,nh:Math.round(r.height),wrap:!!w};});
 const scrollTo=y=>pg.evaluate(y=>{document.body.scrollTop=y;document.documentElement.scrollTop=y;window.dispatchEvent(new Event('scroll'));document.dispatchEvent(new Event('scroll'));},y);
 // ۱) نمای عمومی، با گزینه
 await mk(true);await pg.evaluate(()=>{location.hash='#/site';});await pg.waitForTimeout(900);
 let s=await st();ok(s.wrap&&!s.docked&&s.top>40,`${W}px: at load the navbar stays in place (top ${s.top})`);
 const t0=s.top;
 await scrollTo(60);await pg.waitForTimeout(250);s=await st();ok(!s.docked,`${W}px: small scroll while still visible ⇒ not docked`);
 await scrollTo(t0+400);await pg.waitForTimeout(300);s=await st();
 ok(s.docked&&Math.abs(s.top)<=1,`${W}px: scrolled past ⇒ docked at the top (top ${s.top})`);
 ok(Math.abs(s.w-s.ww)<=1&&Math.abs(s.wh-s.nh)<=1,`${W}px: docked bar keeps its width and its place is reserved (${s.w}/${s.ww}, ${s.wh}/${s.nh})`);
 await pg.screenshot({path:`/tmp/nbdock-${W}.png`});
 await scrollTo(0);await pg.waitForTimeout(300);s=await st();ok(!s.docked&&Math.abs(s.top-t0)<=1,`${W}px: scrolling back ⇒ back in place (top ${s.top})`);
 if(W<600){await scrollTo(t0+400);await pg.waitForTimeout(300);await pg.click('.pg-nb-tg');await pg.waitForTimeout(200);
   ok(await pg.evaluate(()=>{const n=document.querySelector('.pg-navbar');return n.classList.contains('open')&&n.classList.contains('pg-nb-docked')&&n.querySelector('.pg-nb-menu').getBoundingClientRect().height>10;}),`${W}px: ☰ menu opens on the docked bar`);
   await scrollTo(0);}
 // ۲) بدون گزینه: هرگز داک نمی‌شود
 await mk(false);await pg.evaluate(()=>{location.hash='#/x';location.hash='#/site';});await pg.waitForTimeout(900);
 await scrollTo(1200);await pg.waitForTimeout(300);s=await st();ok(!s.wrap&&!s.docked,`${W}px: option off ⇒ navbar scrolls away normally`);
 await scrollTo(0);
 // ۳) طراح: داک نمی‌شود؛ تنظیمات گزینه دارد
 if(W>600){await mk(true);await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(500);
   await pg.evaluate(()=>{portalDesigner(portalPages()[0],[]);});await pg.waitForTimeout(500);
   ok(await pg.locator('.fd-canvas .pg-nb-dock').count()===0,'designer canvas: no docking wrapper');
   await pg.evaluate(()=>{window._nb=portalPages()[0].blocks.find(x=>x.id==='nb');portalBlockEdit(window._nb,()=>{},{page:portalPages()[0]});});await pg.waitForTimeout(400);
   ok(await pg.locator('dialog[open] .pg-nb-stk').isChecked(),'settings show the docking option (checked)');
   await pg.uncheck('dialog[open] .pg-nb-stk');await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(400);
   ok(await pg.evaluate(()=>!('sticky' in window._nb)),'unchecking removes the option');
   // پیش‌نمایش (کادر اسکرول درون پنجره)
   await mk(true);await pg.evaluate(()=>portalPreviewDialog(portalPages()[0],'d'));await pg.waitForTimeout(700);
   const pv=await pg.evaluate(async()=>{const n=document.querySelector('dialog[open] .pg-navbar');let e=n.parentElement;while(e&&!(/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1))e=e.parentElement;
     const sc=e,t0=n.getBoundingClientRect().top;sc.scrollTop=t0-sc.getBoundingClientRect().top+300;sc.dispatchEvent(new Event('scroll'));await new Promise(r=>setTimeout(r,250));
     const r=n.getBoundingClientRect();return {docked:n.classList.contains('pg-nb-docked'),d:Math.round(r.top-Math.max(0,sc.getBoundingClientRect().top))};});
   ok(pv.docked&&Math.abs(pv.d)<=1,'preview dialog: docks at the top of the preview area (Δ '+pv.d+')');
 }
 ok(!errs.length,`${W}px: no page errors ${errs.join('|')}`);await ctx.close();}
 await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
