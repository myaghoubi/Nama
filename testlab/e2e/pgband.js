// 1.109.0: «ردیف» تمام‌عرض در چیدمان صفحهٔ پورتال (مانند row/container-fluid در Bootstrap)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 // صفحه: ردیف هم‌عرض صفحه با زمینه، ردیف تمام‌عرض، سطر معمولی، و ردیفِ درون ستون
 await pg.evaluate(()=>{const p=portalNewPage('خانه',true);
   p.blocks=[{id:'a',t:'text',text:'درون ردیف'},{id:'b',t:'text',text:'سرتاسری'},{id:'c',t:'text',text:'معمولی'},{id:'d',t:'text',text:'درون ستون'}];
   p.layout=[{t:'band',inner:'page',py:'md',st:{bg:'#ff0000'},items:[{t:'f',id:'a'}]},{t:'band',inner:'full',items:[{t:'f',id:'b'}]},{t:'row',cols:[{w:12,wt:12,wm:12,items:[{t:'f',id:'c'}]}]},
     {t:'row',cols:[{w:6,wt:6,wm:12,items:[{t:'band',items:[{t:'f',id:'d'}]}]},{w:6,wt:6,wm:12,items:[]}]}];DB.set('portal',[p]);location.hash='#/site';});
 await pg.waitForTimeout(1000);
 const M=()=>pg.evaluate(()=>{const R=e=>{const q=e.getBoundingClientRect();return [Math.round(q.left),Math.round(q.right)];};
   const pub=document.querySelector('.pg-pub'),host=pub.parentElement,page=document.querySelector('.pg-pub .pg-page');const bands=[...document.querySelectorAll('.pg-pub .pg-band')];
   const txt=t=>[...document.querySelectorAll('.pg-pub .pg-blk')].find(x=>x.textContent.includes(t));
   return {host:R(host),page:R(page),b0:R(bands[0]),b1:R(bands[1]),b3:R(bands[2]),in0:R(txt('درون ردیف')),in1:R(txt('سرتاسری')),row:R(txt('معمولی')),col:R(bands[2].parentElement),
     bg:getComputedStyle(bands[0].querySelector('.pg-bgl')).backgroundColor,hx:document.scrollingElement.scrollWidth>document.scrollingElement.clientWidth||document.body.scrollWidth>document.body.clientWidth};});
 let m=await M();
 ok(m.page[1]-m.page[0]<m.host[1]-m.host[0]-40,'page column is narrower than the window (max-width) '+JSON.stringify([m.page,m.host]));
 ok(Math.abs(m.b0[0]-m.host[0])<=1&&Math.abs(m.b0[1]-m.host[1])<=1,'«ردیف» spans the full page width edge to edge '+JSON.stringify(m.b0));
 ok(m.bg==='rgb(255, 0, 0)','band background is painted');
 ok(Math.abs(m.in0[0]-m.page[0])<=2&&Math.abs(m.in0[1]-m.page[1])<=2,'inner «هم‌عرض صفحه»: content stays aligned with the page column '+JSON.stringify(m.in0));
 ok(Math.abs(m.in1[0]-m.host[0])<=1&&Math.abs(m.in1[1]-m.host[1])<=1,'inner «تمام عرض»: content spans edge to edge');
 ok(Math.abs(m.row[0]-m.page[0])<=2&&Math.abs(m.row[1]-m.page[1])<=2,'a normal row keeps the page width');
 ok(Math.abs(m.b3[0]-m.col[0])<=1&&Math.abs(m.b3[1]-m.col[1])<=1,'band inside a column takes the column width');
 ok(!m.hx,'no horizontal scrollbar');
 await pg.setViewportSize({width:700,height:900});await pg.waitForTimeout(500);m=await M();
 ok(Math.abs(m.b0[0]-m.host[0])<=1&&Math.abs(m.b0[1]-m.host[1])<=1&&Math.abs(m.in0[0]-m.page[0])<=2,'re-fits after resize');
 await pg.setViewportSize({width:1400,height:900});
 // پیش‌نمایش موبایل: هم‌عرض قاب
 await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(500);
 await pg.evaluate(()=>portalPreviewDialog(portalPages()[0],'m'));await pg.waitForTimeout(700);
 const pv=await pg.evaluate(()=>{const f=document.querySelector('dialog[open] .pg-pvframe').getBoundingClientRect(),b=document.querySelector('dialog[open] .pg-band').getBoundingClientRect();return [Math.round(f.left),Math.round(f.right),Math.round(b.left),Math.round(b.right)];});
 ok(Math.abs(pv[0]-pv[2])<=1&&Math.abs(pv[1]-pv[3])<=1,'preview (mobile frame): band spans the frame '+pv);
 await pg.keyboard.press('Escape');await pg.waitForTimeout(300);
 // داک شدن ردیف (1.109.1): بالا و پایین
 await pg.evaluate(()=>{const p=portalPages()[0];
   p.blocks=[{id:'t0',t:'text',text:'بالا\n'.repeat(5)},{id:'top',t:'text',text:'ردیف داک بالا'},{id:'long',t:'text',text:'محتوا\n'.repeat(160)},{id:'bot',t:'text',text:'ردیف داک پایین'},{id:'end',t:'text',text:'پایان\n'.repeat(60)}];
   p.layout=[{t:'f',id:'t0'},{t:'band',inner:'page',dock:'top',st:{bg:'#00aa00'},items:[{t:'f',id:'top'}]},{t:'f',id:'long'},{t:'band',inner:'page',dock:'bottom',st:{bg:'#0000aa'},items:[{t:'f',id:'bot'}]},{t:'f',id:'end'}];
   portalSave([p]);location.hash='#/x';});await pg.waitForTimeout(400);await pg.evaluate(()=>{location.hash='#/site';});
 await pg.waitForFunction(()=>/ردیف داک بالا/.test((document.querySelector('.pg-pub .pg-page')||{}).textContent||''),null,{timeout:15000});await pg.waitForTimeout(1200);
 const D=()=>pg.evaluate(()=>{const host=document.querySelector('.pg-pub').parentElement.getBoundingClientRect(),page=document.querySelector('.pg-pub .pg-page').getBoundingClientRect();
   const B=t=>{const blk=[...document.querySelectorAll('.pg-pub .pg-blk')].find(x=>x.textContent.includes(t)),b=blk.closest('.pg-band'),r=b.getBoundingClientRect(),ir=blk.getBoundingClientRect();
     return {d:b.classList.contains('pg-band-docked'),top:Math.round(r.top),bot:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right),il:Math.round(ir.left),ir:Math.round(ir.right),bg:getComputedStyle(b.querySelector(':scope>.pg-bgl')).backgroundColor};};
   return {T:B('ردیف داک بالا'),Bm:B('ردیف داک پایین'),H:[Math.round(host.left),Math.round(host.right)],P:[Math.round(page.left),Math.round(page.right)],vh:innerHeight};});
 const sc=y=>pg.evaluate(y=>{document.body.scrollTop=y;document.documentElement.scrollTop=y;document.dispatchEvent(new Event('scroll'));},y);
 let d=await D();
 ok(!d.T.d&&d.T.top>40,'top-dock band: in place at load');
 ok(d.Bm.d&&Math.abs(d.Bm.bot-d.vh)<=1,'bottom-dock band: its place is below the fold ⇒ docked at the bottom of the window ('+d.Bm.bot+'/'+d.vh+')');
 ok(d.Bm.l===d.H[0]&&d.Bm.r===d.H[1]&&Math.abs(d.Bm.il-d.P[0])<=2&&d.Bm.bg==='rgb(0, 0, 170)','docked bottom band keeps full width, page-aligned content and its background');
 await sc(900);await pg.waitForTimeout(300);d=await D();
 ok(d.T.d&&Math.abs(d.T.top)<=1&&d.T.l===d.H[0]&&d.T.r===d.H[1],'top-dock band: scrolled past ⇒ docked at the top, full width '+JSON.stringify(d.T));
 ok(Math.abs(d.T.il-d.P[0])<=2&&Math.abs(d.T.ir-d.P[1])<=2&&d.T.bg==='rgb(0, 170, 0)','docked top band: content stays aligned with the page column; background kept');
 // رسیدن به جای ردیف پایین ⇒ سر جای خودش
 const y=await pg.evaluate(()=>{const blk=[...document.querySelectorAll('.pg-pub .pg-blk')].find(x=>x.textContent.includes('ردیف داک پایین'));const w=blk.closest('.pg-band-dock');return Math.round(w.getBoundingClientRect().top+document.body.scrollTop-200);});
 await sc(y);await pg.waitForTimeout(300);d=await D();
 ok(!d.Bm.d&&d.Bm.top>150&&d.Bm.top<260,'bottom-dock band: once its place is in view ⇒ back in place ('+d.Bm.top+')');
 await sc(y+2500);await pg.waitForTimeout(300);d=await D();
 ok(d.Bm.d&&Math.abs(d.Bm.bot-d.vh)<=1,'bottom-dock band: scrolled past ⇒ docked at the bottom again');
 await sc(0);await pg.waitForTimeout(300);d=await D();
 ok(!d.T.d&&d.T.top>40,'top-dock band: back to top ⇒ in place again');
 ok(!(await pg.evaluate(()=>document.body.scrollWidth>document.body.clientWidth)),'no horizontal scrollbar with docked bands');
 // طراح: ابزار «ردیف» در جعبه‌ابزار چیدمان، افزودن و تنظیم
 await pg.evaluate(()=>{const p=portalPages()[0];p.layout=[];p.blocks=[];portalSave([p]);portalDesigner(portalPages()[0],[]);});await pg.waitForTimeout(600);
 const pi=pg.locator('.fd-pi[data-k="band"]');ok(await pi.count()===1&&/ردیف/.test(await pi.textContent()),'layout toolbox has «ردیف»');
 ok(await pg.evaluate(()=>{const s=document.querySelector('.fd-pi[data-k="band"] svg, .fd-pi[data-k="band"] [data-lucide] svg');return !!s&&s.innerHTML.length>10;}),'«ردیف» tool icon renders');
 await pi.focus();await pi.press('Enter');await pg.waitForTimeout(400);
 ok(await pg.locator('.fd-canvas .fd-blk.fd-band .fd-bandbox .fd-zone').count()===1,'band added to the canvas with a drop zone');
 await pg.click('.fd-canvas .fd-blk.fd-band .fd-bar button[aria-label="ویرایش"]');await pg.waitForSelector('dialog[open] .pg-band-inner');
 await pg.selectOption('dialog[open] .pg-band-inner','full');await pg.selectOption('dialog[open] .pg-band-pad','lg');await pg.fill('dialog[open] .pg-band-mh','300');
 await pg.selectOption('dialog[open] .pg-band-dock-sel','bottom');
 await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(400);
 ok(/داک پایین/.test(await pg.textContent('.fd-canvas .fd-blk.fd-band .fd-name')),'dock option saved (label shows «داک پایین»)');
 ok(await pg.locator('.fd-canvas .pg-band-docked, .fd-canvas .pg-band-dock').count()===0,'designer canvas never docks');
 ok(/تمام عرض/.test(await pg.textContent('.fd-canvas .fd-blk.fd-band .fd-name')),'band settings applied (label shows «تمام عرض»)');
 ok(await pg.locator('.fd-canvas .fd-blk.fd-band .fd-style').count()===1,'band has the background (🎨) tool');
 ok(!errs.length,'no page errors '+errs.join(' | '));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
