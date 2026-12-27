// 1.100.0: کارت‌های اطلاعاتی — زمینه و ظاهر (رنگ، تصویر، شفافیت، تاری…) برای کل کارت، هر عنصر و گره‌های چیدمان در صفحهٔ طراحی کارت؛
// متن‌های طولانی با «حداکثر خطوط نمایش» و دکمهٔ «بیشتر…» در انتهای متن، و چینش متن (راست، چپ، وسط، تمام‌چین).
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());await ctx.route('**/rest/v1/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 const LONG='این یک متن بسیار طولانی برای آزمون است که باید در کارت فقط در چند خط نمایش داده شود و بقیهٔ آن با زدن دکمهٔ بیشتر دیده شود. '.repeat(6);
 await pg.evaluate(LONG=>{Store.forms=[...Store.forms,{id:'fN',title:'یادداشت‌ها',fields:[{id:'t',label:'عنوان',type:'text'},{id:'d',label:'شرح',type:'textarea'}]}];
   const R=Store.records;R.fN=[{id:'n1',createdAt:Date.now(),data:{t:'کوتاه',d:LONG}}];Store.records=R;
   DB.set('cards',[{id:'cN',name:'کارت یادداشت',src:{type:'form',id:'fN'},w:'md',items:[{id:'i1',type:'val',fid:'t',lbl:'side',sz:'md',lines:2},{id:'i2',type:'val',fid:'d',lbl:'top',sz:'md',lines:2,al:'justify'}],layout:[{t:'f',id:'i1'},{t:'f',id:'i2'}],def:true}]);},LONG);
 // ---- ۱) نمایش: خطوط محدود + «بیشتر…» ----
 await pg.evaluate(()=>{location.hash='#/records/fN';});await pg.waitForSelector('.dcard .dc-clamp',{timeout:10000});await pg.waitForTimeout(300);
 const m1=await pg.evaluate(()=>{const vs=[...document.querySelectorAll('.dcard .dc-clamp')];const long=vs.find(v=>v.textContent.length>100),short=vs.find(v=>v.textContent.length<20);
   const lh=parseFloat(getComputedStyle(long).lineHeight)||20;const more=long.parentElement.querySelector('.dc-more'),smore=short.parentElement.querySelector('.dc-more');
   return {h:long.clientHeight,lh,lines:getComputedStyle(long).webkitLineClamp,al:getComputedStyle(long).textAlign,more:!!more&&!more.hidden,smore:!!smore&&!smore.hidden,full:long.scrollHeight};});
 ok(m1.lines==='2'&&m1.h<=m1.lh*2+4&&m1.full>m1.h*1.5,`متن طولانی فقط در ۲ خط نمایش داده می‌شود (${m1.h}px از ${m1.full}px)`);
 ok(m1.more&&!m1.smore,'دکمهٔ «بیشتر…» فقط برای متنی که واقعاً بریده شده دیده می‌شود');
 ok(m1.al==='justify','چینش «تمام‌چین» روی متن اعمال شده است');
 await pg.click('.dcard .dc-more:not([hidden])');await pg.waitForTimeout(150);
 const m2=await pg.evaluate(()=>{const v=[...document.querySelectorAll('.dcard .dc-clamp')].find(v=>v.textContent.length>100);return {h:v.clientHeight,full:v.scrollHeight,open:v.classList.contains('open'),btn:v.parentElement.querySelector('.dc-more').textContent};});
 ok(m2.open&&m2.h>=m2.full-2&&m2.btn==='کمتر','با زدن «بیشتر…» متن کامل نمایش داده می‌شود و دکمه «کمتر» می‌شود');
 await pg.click('.dcard .dc-more:not([hidden])');ok(await pg.evaluate(()=>![...document.querySelectorAll('.dcard .dc-clamp')].find(v=>v.textContent.length>100).classList.contains('open')),'«کمتر» دوباره متن را کوتاه می‌کند');
 // ---- ۲) طراحی کارت: تنظیم خطوط و چینش در پنجرهٔ عنصر ----
 await pg.evaluate(()=>{location.hash='#/cards/cN';});await pg.waitForSelector('.crd-des .fd-style',{timeout:10000});await pg.click('.crd-meta>summary');
 const nSty=await pg.$$eval('.crd-des .fd-style',a=>a.length);ok(nSty>=2,'نوار هر عنصر در طراح کارت دکمهٔ «زمینه و ظاهر» دارد');
 const iEdit=await pg.$$eval('.crd-des .fd-bar',a=>a.findIndex(x=>/شرح/.test(x.textContent)));
 await pg.click(`.crd-des .fd-bar >> nth=${iEdit} >> button[aria-label="ویرایش"]`);await pg.waitForSelector('.dc-ed-lines');
 ok(await pg.inputValue('.dc-ed-lines')==='2'&&await pg.inputValue('.dc-ed-al')==='justify','پنجرهٔ عنصر: «حداکثر خطوط نمایش» و «چینش متن» با مقدار فعلی');
 await pg.selectOption('.dc-ed-lines','4');await pg.selectOption('.dc-ed-al','right');await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(300);
 const pv1=await pg.evaluate(()=>{const v=[...document.querySelectorAll('.crd-prev .dc-clamp')].find(v=>v.textContent.length>100);return v?{l:getComputedStyle(v).webkitLineClamp,al:getComputedStyle(v).textAlign}:null;});
 ok(pv1&&pv1.l==='4'&&pv1.al==='right','پیش‌نمایش کارت بی‌درنگ ۴ خط و راست‌چین را نشان می‌دهد');
 // ---- ۳) زمینه و ظاهر عنصر ----
 const iSty=await pg.$$eval('.crd-des .fd-bar',a=>a.findIndex(x=>/عنوان/.test(x.textContent)&&!/شرح/.test(x.textContent)));
 await pg.click(`.crd-des .fd-bar >> nth=${iSty} >> .fd-style`);await pg.waitForSelector('.pg-bgdlg');
 ok(!!(await pg.$('.pg-bg-tr'))&&!!(await pg.$('.pg-bg-blur'))&&!!(await pg.$('.pg-bg-pick')),'همان پنجرهٔ زمینهٔ پورتال: رنگ، تصویر، شفافیت، تاری، فاصله، گردی');
 await pg.check('.pg-bg-on');await pg.fill('.pg-bg-color','#fde68a');await pg.dispatchEvent('.pg-bg-color','input');
 await pg.$eval('.pg-bg-tr',e=>{e.value=20;e.dispatchEvent(new Event('input'));});await pg.$eval('.pg-bg-blur',e=>{e.value=3;e.dispatchEvent(new Event('input'));});await pg.click('.pg-bg-ok');await pg.waitForTimeout(300);
 const it1=await pg.evaluate(()=>{const el=[...document.querySelectorAll('.crd-prev .dc-it.pg-hasbg')].find(e=>/کوتاه/.test(e.textContent));const l=el&&el.querySelector(':scope>.pg-bgl');
   return el?{op:getComputedStyle(l).opacity,bg:getComputedStyle(l).backgroundColor,bd:getComputedStyle(el).backdropFilter}:null;});
 ok(it1&&it1.op==='0.8'&&it1.bg==='rgb(253, 230, 138)'&&/blur\(3px\)/.test(it1.bd),'پیش‌نمایش: عنصر با رنگ، شفافیت ۲۰٪ و تاری');
 ok(await pg.evaluate(()=>!!document.querySelector('.crd-des .pg-hasbg')),'بوم طراح کارت هم زمینهٔ عنصر را نشان می‌دهد');
 // ---- ۴) زمینهٔ کل کارت ----
 await pg.click('.crd-bg');await pg.waitForSelector('.pg-bgdlg');await pg.check('.pg-bg-on');await pg.fill('.pg-bg-color','#1e3a8a');await pg.dispatchEvent('.pg-bg-color','input');
 await pg.$eval('.pg-bg-tr',e=>{e.value=50;e.dispatchEvent(new Event('input'));});await pg.click('.pg-bg-ok');await pg.waitForTimeout(300);
 const cd=await pg.evaluate(()=>{const c=document.querySelector('.crd-prev .dcard');const l=c&&c.querySelector(':scope>.pg-bgl');return c?{has:c.classList.contains('pg-hasbg'),op:l&&getComputedStyle(l).opacity,bg:l&&getComputedStyle(l).backgroundColor}:null;});
 ok(cd&&cd.has&&cd.op==='0.5'&&cd.bg==='rgb(30, 58, 138)','زمینهٔ کل کارت (رنگ و شفافیت ۵۰٪) در پیش‌نمایش');
 // ---- ۵) گرهٔ چیدمان (پنل) ----
 const ok5=await pg.evaluate(()=>{const C=DB.get('cards',[])[0];return true;});
 // ذخیره و ماندگاری
 await pg.click('.btn.primary >> text=ذخیرهٔ کارت');await pg.waitForTimeout(400);
 const saved=await pg.evaluate(()=>{const c=DB.get('cards',[]).find(x=>x.id==='cN');return {cst:c.st,i1:c.items.find(i=>i.id==='i1').st,i2:c.items.find(i=>i.id==='i2')};});
 ok(saved.cst&&saved.cst.bg==='#1e3a8a'&&saved.cst.tr===50&&saved.i1&&saved.i1.bg==='#fde68a'&&saved.i2.lines===4&&saved.i2.al==='right','ذخیرهٔ کارت: زمینهٔ کارت، زمینهٔ عنصر، خطوط و چینش ماندگار شدند');
 // صفحهٔ رکوردها همان ظاهر را دارد
 await pg.evaluate(()=>{location.hash='#/records/fN';});await pg.waitForSelector('.dcard.pg-hasbg',{timeout:10000});
 const rv=await pg.evaluate(()=>({card:!!document.querySelector('.dcard.pg-hasbg>.pg-bgl'),item:!!document.querySelector('.dcard .dc-it.pg-hasbg'),l:getComputedStyle([...document.querySelectorAll('.dcard .dc-clamp')].find(v=>v.textContent.length>100)).webkitLineClamp}));
 ok(rv.card&&rv.item&&rv.l==='4','صفحهٔ رکوردها: کارت با زمینهٔ کارت و عنصر، و متن ۴ خطی');
 // گرهٔ چیدمان با st هم رندر می‌شود (پنل)
 const pn=await pg.evaluate(()=>{const C=JSON.parse(JSON.stringify(DB.get('cards',[])[0]));C.layout=[{t:'panel',title:'بخش',items:[{t:'f',id:'i1'}],st:{bg:'#10b981',pad:6}},{t:'f',id:'i2'}];const el=crdRender(C,recordsOf('fN')[0]);document.body.append(el);
   const p=el.querySelector('.fl-panel.pg-hasbg');const r=!!p&&getComputedStyle(p.querySelector(':scope>.pg-bgl')).backgroundColor==='rgb(16, 185, 129)';el.remove();return r;});
 ok(pn,'گره‌های چیدمان کارت (پنل) هم زمینه می‌گیرند');
 await pg.screenshot({path:path.join(SHOTS,'cardbg.png')});
 ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
 await b.close();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exit(1);});
