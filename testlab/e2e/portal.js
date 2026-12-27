// پورتال سازمان (1.75.0+): مدل داده، صفحهٔ منو، طراح (fdDesigner با کیت پورتال، ستون تودرتو، نقطه‌شکست‌ها)، بلوک‌ها، مسیر عمومی، zip، فرم‌ساز
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(400);

 // ۱) منو و مسیر
 ok(await pg.evaluate(()=>MENU.some(m=>m[0]==='portal')&&allowedRoute('portal')),'منوی «پورتال سازمان» موجود و مجاز است');

 // ۲) مدل داده (نسخهٔ ۲) + تبدیل خودکار نسخهٔ ۱
 const dm=await pg.evaluate(()=>{const r3=pgNewRow(3),r4=pgNewRow(4),r2=pgNewRow(2);
   const v1={id:'old',title:'قدیمی',rows:[{cols:[{w:8,b:{t:'text',text:'الف'}},{w:4,b:null}]}]},n=portalNorm(v1);
   return {w3:r3.cols.map(c=>c.w),w4t:r4.cols.map(c=>c.wt),w2m:r2.cols.map(c=>c.wm),home:portalNewPage('x',true).home,
     mig:n.layout[0].cols.map(c=>[c.w,c.wt,c.wm,c.items.length]),mb:n.blocks.length,mid:n.blocks[0].id,stable:portalNorm(v1).blocks[0].id===n.blocks[0].id,norows:!('rows' in n)};});
 ok(JSON.stringify(dm.w3)==='[4,4,4]'&&JSON.stringify(dm.w4t)==='[6,6,6,6]'&&JSON.stringify(dm.w2m)==='[12,12]','pgNewRow: عرض پیش‌فرض دسکتاپ/تبلت/موبایل درست است');
 ok(dm.home===true,'portalNewPage(home) پرچم صفحهٔ پیش‌فرض را می‌گذارد');
 ok(JSON.stringify(dm.mig)==='[[8,8,12,1],[4,4,12,0]]'&&dm.mb===1&&dm.stable&&dm.norows,'صفحهٔ نسخهٔ ۱ (rows) با شناسه‌های پایدار به نسخهٔ ۲ (blocks+layout) تبدیل می‌شود');

 // ۳) پاکسازی HTML متن پیشرفته
 const safe=await pg.evaluate(()=>portalSafeHtml('<p onclick="x()">سلام<script>alert(1)<\/script></p><b>تاکید</b>'));
 ok(!/script/i.test(safe)&&!/onclick/i.test(safe)&&/سلام/.test(safe)&&/<b>تاکید/.test(safe),'portalSafeHtml اسکریپت و onclick را حذف و متن سالم را نگه می‌دارد');

 // ۴) صفحهٔ منو + افزودن صفحه → طراح پیشرفته (مانند فرم‌ساز) با ابزارهای محتوا
 await pg.evaluate(()=>{DB.set('portal',[]);location.hash='#/portal';});await pg.waitForTimeout(250);
 // دکمهٔ شناور (.fab) هنگام نمایش به نوار پایین صفحه منتقل و به .btn.primary تبدیل می‌شود
 ok(await pg.evaluate(()=>[...document.querySelectorAll('.fbar .btn,.btn')].some(b=>b.textContent.includes('صفحهٔ جدید'))),'صفحهٔ پورتال دکمهٔ افزودن صفحه را دارد');
 ok(await pg.$('.pg-exp')!==null&&await pg.$('.pg-imp')!==null,'دکمه‌های ذخیره/بارگذاری zip در صفحهٔ پورتال هستند');
 await pg.evaluate(()=>{const b=[...document.querySelectorAll('.fbar .btn,.btn')].find(x=>x.textContent.includes('صفحهٔ جدید'));b&&b.click();});await pg.waitForTimeout(300);
 ok(await pg.$('.pg-design .fd-canvas')!==null&&await pg.$('.pg-design .fd-pal')!==null,'افزودن صفحه، طراح کشیدن‌ورها کردن (fdDesigner) را باز می‌کند');
 ok(await pg.evaluate(()=>portalPages().length===1&&portalPages()[0].home===true),'اولین صفحه ساخته و صفحهٔ پیش‌فرض شد');
 const pal=await pg.evaluate(()=>({k:[...document.querySelectorAll('.fd-pi')].map(b=>b.dataset.k)}));
 ok(['text','rich','image','slider','file','form','report','process','menu','link','map','row1','row2','panel','tabs'].every(k=>pal.k.includes(k))&&!pal.k.includes('email')&&!pal.k.includes('textarea'),'جعبه‌ابزار: ابزارهای محتوا و چیدمان به‌جای فیلدهای فرم');
 ok(await pg.evaluate(()=>document.querySelectorAll('.fd-bpsw button').length===3),'سوییچ اندازهٔ صفحه (دسکتاپ/تبلت/موبایل) هست');
 const tap=async(sel)=>{const bb=await pg.$eval(sel,el=>{el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});await pg.mouse.move(bb.x,bb.y);await pg.mouse.down();await pg.mouse.up();await pg.waitForTimeout(200);};
 const L0=()=>pg.evaluate(()=>portalPages()[0].layout);

 // ۵) سطر دو ستونه + انتخاب ستون اول + افزودن «متن ساده» از جعبه‌ابزار
 await tap('.fd-pi[data-k="row2"]');
 ok(await pg.evaluate(()=>document.querySelectorAll('.fd-row>.fl-col').length===2&&document.querySelectorAll('.fd-row .fd-resize-i').length===2),'سطر ۲ ستونه با گریپ تغییر عرض مستقل برای هر ستون');
 ok(await pg.$$eval('.fd-canvas .fd-resize-i',a=>a.length>0&&a.every(e=>{const c=x=>{const r=x.getBoundingClientRect();return r.y+r.height/2;};return Math.abs(c(e)-c(e.parentElement.querySelector(':scope>.fd-zone')))<=1;})),'گریپ عرض ستون هم‌مرکز کادر همان ستون است (نه بالاتر، به‌خاطر دکمهٔ «نام»)');
 await pg.evaluate(()=>document.querySelector('.fd-row>.fl-col .fd-zone .fd-ph').click());await pg.waitForTimeout(150);
 await tap('.fd-pi[data-k="text"]');
 await pg.waitForTimeout(150);
 // از 1.83.0: متن ساده بدون گفتگو، درجا در همان کادر ویرایش می‌شود
 ok(await pg.$('dialog[open]')===null&&await pg.evaluate(()=>document.activeElement&&document.activeElement.classList.contains('pg-inl-text')),'متن ساده بدون گفتگو و با فوکوس در همان کادر باز شد');
 await pg.keyboard.type('سلام پورتال');await pg.evaluate(()=>document.activeElement.blur());await pg.waitForTimeout(250);
 ok(await pg.evaluate(()=>{const p=portalPages()[0],it=p.layout[0].cols[0].items[0],bk=p.blocks.find(x=>x.id===it.id);return it.t==='f'&&bk&&bk.t==='text'&&bk.text==='سلام پورتال';}),'بلوک متن ساده در ستون اول ذخیره شد');
 // انصراف در ویرایشگرِ ابزار تازه ⇒ چیزی افزوده نمی‌شود
 const nb=await pg.evaluate(()=>portalPages()[0].blocks.length);
 await tap('.fd-pi[data-k="map"]');
 await pg.evaluate(()=>{const d=document.querySelector('dialog.dlg');[...d.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='انصراف').click();});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>portalPages()[0].blocks.length)===nb,'انصراف در ویرایشگر ابزار تازه چیزی اضافه نمی‌کند');

 // ۶) ستون تودرتو: سطر سه‌ستونه درون ستون دوم
 await pg.evaluate(()=>{const cols=document.querySelectorAll('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col');cols[1].querySelector('.fd-zone .fd-ph').click();});await pg.waitForTimeout(150);
 await tap('.fd-pi[data-k="row3"]');
 ok(await pg.evaluate(()=>{const c=portalPages()[0].layout[0].cols[1].items[0];return c&&c.t==='row'&&c.cols.length===3;}),'سطر سه‌ستونه درون ستون دوم قرار گرفت (ستون تودرتو)');

 // ۷) تغییر عرض مستقل: فقط همان ستون و فقط برای اندازهٔ جاری؛ ستون کناری تغییر نمی‌کند
 const w0=(await L0())[0].cols.map(c=>[c.w,c.wt,c.wm]);
 const g=await pg.$eval('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col>.fd-resize-i',el=>{const r=el.getBoundingClientRect(),row=el.closest('.fd-row').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,u:row.width/12};});
 await pg.mouse.move(g.x,g.y);await pg.mouse.down();await pg.mouse.move(g.x-g.u*2.1,g.y,{steps:8});await pg.mouse.up();await pg.waitForTimeout(250);
 const w1=(await L0())[0].cols.map(c=>[c.w,c.wt,c.wm]);
 ok(w1[0][0]===8&&w1[1][0]===w0[1][0]&&w1[0][1]===w0[0][1]&&w1[0][2]===w0[0][2],'کشیدن گریپ ستون اول: دسکتاپ ۶→۸، ستون کناری و تبلت/موبایل بی‌تغییر ('+JSON.stringify(w0)+'→'+JSON.stringify(w1)+')');
 ok(await pg.evaluate(()=>{const c=document.querySelectorAll('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col');return c[1].offsetTop>c[0].offsetTop+5;}),'جمع ۸+۶ بیش از ۱۲ ⇒ ستون دوم به سطر بعد رفت');
 // تبلت: عرض جدا
 await pg.evaluate(()=>document.querySelector('.fd-bpsw button[data-bp="t"]').click());await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>document.querySelector('.fd-canvas').classList.contains('pg-bp-t')&&document.querySelector('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col').style.gridColumn==='span 6'),'در حالت تبلت عرض‌های تبلت نمایش داده می‌شود');
 const g2=await pg.$eval('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col>.fd-resize-i',el=>{const r=el.getBoundingClientRect(),row=el.closest('.fd-row').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,u:row.width/12};});
 await pg.mouse.move(g2.x,g2.y);await pg.mouse.down();await pg.mouse.move(g2.x+g2.u*2.1,g2.y,{steps:8});await pg.mouse.up();await pg.waitForTimeout(250);
 const w2=(await L0())[0].cols.map(c=>[c.w,c.wt,c.wm]);
 ok(w2[0][1]===4&&w2[0][0]===8&&w2[1][1]===w1[1][1],'تبلت: ستون اول ۶→۴ بدون تغییر دسکتاپ یا ستون کناری ('+JSON.stringify(w2)+')');
 await pg.evaluate(()=>document.querySelector('.fd-bpsw button[data-bp="m"]').click());await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>[...document.querySelectorAll('.fd-canvas>.fd-zone>.fd-blk>.fd-row>.fl-col')].every(c=>c.style.gridColumn==='span 12')),'موبایل: ستون‌ها تمام‌عرض (پیش‌فرض)');
 await pg.evaluate(()=>document.querySelector('.fd-bpsw button[data-bp="d"]').click());await pg.waitForTimeout(150);
 // ویرایش سطر: جدول عرض سه اندازه
 await pg.evaluate(()=>{const b=document.querySelector('.fd-canvas>.fd-zone>.fd-blk.fd-row, .fd-canvas>.fd-zone>.fd-blk');b.querySelector('.fd-bar .icon-btn').click();});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>document.querySelectorAll('dialog.dlg .pg-rt-r').length===2&&document.querySelectorAll('dialog.dlg .pg-rt-r select').length===6),'ویرایش سطر: عرض هر ستون برای سه اندازه');
 await pg.evaluate(()=>{const d=document.querySelector('dialog.dlg');const s=d.querySelectorAll('.pg-rt-r select');s[2].value='6';s[2].dispatchEvent(new Event('change'));[...d.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='تأیید').click();});await pg.waitForTimeout(200);
 ok((await L0())[0].cols[0].wm===6,'عرض موبایل از گفتگوی سطر ذخیره شد');
 // برگرداندن (undo)
 await pg.evaluate(()=>[...document.querySelectorAll('.fd-head .btn')].find(b=>b.textContent.includes('برگرداندن')).click());await pg.waitForTimeout(200);
 ok((await L0())[0].cols[0].wm===12,'برگرداندن (undo) آخرین تغییر را برمی‌گرداند');

 // ۷ب) نمای عمومی با کوئری ظرف: عرض ستون بر اساس اندازهٔ صفحه
 await pg.evaluate(()=>{orgPut({id:'org-test-1',name:'سازمان آزمون',dev:false});ORG_ID='org-test-1';location.hash='#/org-test-1';});await pg.waitForTimeout(300);
 const spans=async()=>pg.evaluate(()=>[...document.querySelectorAll('.pg-page>.pg-grid>.pg-gc')].map(c=>getComputedStyle(c).gridColumnStart));
 ok(JSON.stringify(await spans())==='["span 8","span 6"]','نمای عمومی دسکتاپ: عرض‌های دسکتاپ');
 await pg.setViewportSize({width:760,height:950});await pg.waitForTimeout(200);
 ok(JSON.stringify(await spans())==='["span 4","span 6"]','نمای عمومی تبلت: عرض‌های تبلت');
 await pg.setViewportSize({width:400,height:900});await pg.waitForTimeout(200);
 ok(JSON.stringify(await spans())==='["span 12","span 12"]','نمای عمومی موبایل: عرض‌های موبایل');
 await pg.setViewportSize({width:1300,height:950});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>!!document.querySelector('.pg-page .pg-gc .pg-grid')),'سطر تودرتو در نمای عمومی رندر شد');

 // ۸) مسیر عمومی #/<شناسهٔ‌سازمان> (بدون ورود)
 await pg.evaluate(()=>{orgPut({id:'org-test-1',name:'سازمان آزمون',dev:false});ORG_ID='org-test-1';
   DB.set('portal',[{id:'ph',home:true,title:'خانه',rows:[{cols:[{w:12,b:{t:'text',text:'به پورتال خوش آمدید'}}]}]},
     {id:'pa',home:false,title:'درباره',rows:[{cols:[{w:12,b:{t:'text',text:'صفحهٔ درباره ما'}}]}]}]);});
 await pg.evaluate(()=>{location.hash='#/x';location.hash='#/org-test-1';});await pg.waitForTimeout(300);
 ok(await pg.$('.pg-pub')!==null,'مسیر عمومی سازمان، پورتال را نمایش می‌دهد');
 ok(await pg.$('.login')===null,'در نمای عمومی فرم ورود نمایش داده نمی‌شود');
 ok((await pg.evaluate(()=>document.querySelector('.pg-pub').textContent)).includes('خوش آمدید'),'صفحهٔ پیش‌فرض (خانه) نمایش داده می‌شود');
 ok(await pg.$('.pg-pub-bar .pg-login')===null,'از 1.87.0 دکمهٔ ثابت «ورود به سیستم» در نوار بالای پورتال نیست (محتوای «ورود به سیستم» جای آن است)');
 await pg.evaluate(()=>location.hash='#/org-test-1/pa');await pg.waitForTimeout(300);
 ok((await pg.evaluate(()=>document.querySelector('.pg-pub').textContent)).includes('درباره ما'),'زیرصفحهٔ پورتال با شناسهٔ صفحه نمایش داده می‌شود');

 // ۸ب) جای منو: پورتال زیر «پایگاه‌دادهٔ سازمان» (setup) در گروه data، نه در گروه design
 const grp=await pg.evaluate(()=>{const d=MENU_GROUPS.find(g=>g.id==='data'),des=MENU_GROUPS.find(g=>g.id==='design');return {dataHas:d.items.includes('portal'),afterSetup:d.items[d.items.indexOf('setup')+1]==='portal',designHas:des.items.includes('portal')};});
 ok(grp.dataHas&&grp.afterSetup&&!grp.designHas,'گزینهٔ پورتال زیر «پایگاه‌دادهٔ سازمان» قرار گرفت');

 // ۸ج) بلوک فرایند و پیش‌فرض نحوهٔ نمایش بلوک‌ها
 ok(await pg.evaluate(()=>PORTAL_BLOCKS.some(x=>x[0]==='process')),'بلوک «اتصال به فرایند» در پالت هست');

 // ۸د) نمایش فرم/گزارش/فرایند در کادر (embed) در نمای عمومی
 await pg.evaluate(()=>{
   Store.forms=[{id:'pf',title:'فرم تماس',fields:[{id:'nm',type:'text',label:'نام'}]}];
   DB.set('reports',[{id:'pr',title:'گزارش من',src:'pf',chart:'kpi',measures:[{agg:'count'}],dims:[],cols:[]}]);
   DB.set('processes',[{id:'pp',name:'فرایند نمونه',status:'active',description:'شرح',xml:'<?xml version="1.0"?><bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" id="d1" targetNamespace="x"><bpmn:process id="P1" isExecutable="false"><bpmn:startEvent id="s1"/></bpmn:process><bpmndi:BPMNDiagram id="di"><bpmndi:BPMNPlane id="pl" bpmnElement="P1"><bpmndi:BPMNShape id="s1_di" bpmnElement="s1"><dc:Bounds xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" x="100" y="100" width="36" height="36"/></bpmndi:BPMNShape></bpmndi:BPMNPlane></bpmndi:BPMNDiagram></bpmn:definitions>'}]);
   DB.set('portal',[{id:'ph',home:true,title:'خانه',rows:[
     {cols:[{w:6,b:{t:'form',formId:'pf',view:'embed'}},{w:6,b:{t:'report',reportId:'pr',view:'embed'}}]},
     {cols:[{w:12,b:{t:'process',procId:'pp',view:'embed'}}]}]}]);
   location.hash='#/org-test-1';});
 await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>document.querySelectorAll('.pg-embed-box').length===3),'سه بلوک به‌صورت کادر (embed) نمایش داده شد');
 ok(await pg.evaluate(()=>!!document.querySelector('.pg-embed-box .form-fields')),'فرم تعبیه‌شده به‌صورت درون‌خطی رندر شد');
 ok(await pg.evaluate(()=>!!document.querySelector('.pg-bpmn')),'کادر نمودار فرایند موجود است');

 // ۸ه) ثبت رکورد از فرمِ تعبیه‌شده
 const n0=await pg.evaluate(()=>(Store.records.pf||[]).length);
 await pg.evaluate(()=>{const inp=document.querySelector('.pg-embed-box .form-fields input,.pg-embed-box .form-fields textarea');if(inp){inp.value='علی';inp.dispatchEvent(new Event('input',{bubbles:true}));}});
 await pg.evaluate(()=>{const btn=[...document.querySelectorAll('.pg-embed-box .btn')].find(b=>b.textContent.trim()==='ثبت');btn&&btn.click();});
 await pg.waitForTimeout(250);
 ok(await pg.evaluate(()=>(Store.records.pf||[]).length)===n0+1,'ثبت رکورد از فرم تعبیه‌شده کار می‌کند');

 // ۸و) فاز ۳: بازدیدکنندهٔ غیرعضو — مسیر UUID از آینهٔ عمومی (dirRpc) می‌خواند، نه صفحهٔ لاگین
 const UUID='12345678-1234-4123-8123-1234567890ab';
 await pg.evaluate((oid)=>{ // شبیه‌سازی: نه عضو این سازمان، آینهٔ عمومی را mock می‌کنیم
   window.dirRpc=async(fn,args)=>{if(fn==='fb_portal_get'&&args&&args.o===oid)return [{id:'rp',home:true,title:'خانهٔ عمومی',rows:[{cols:[{w:12,b:{t:'text',text:'محتوای راه‌دور پورتال'}}]}]}];return null;};
   location.hash='#/'+oid;},UUID);
 await pg.waitForTimeout(500);
 ok(await pg.$('.pg-pub')!==null&&await pg.$('.login')===null,'مسیر UUID بازدیدکننده را به پورتال می‌برد، نه صفحهٔ لاگین');
 ok((await pg.evaluate(()=>document.querySelector('.pg-pub').textContent)).includes('محتوای راه‌دور'),'محتوای پورتال از آینهٔ عمومی (تابع سرور) خوانده و نمایش داده شد');
 // سازمانِ موجود بدون پورتال ([]) → پیام «منتشر نکرده»؛ شناسهٔ ناموجود (null) → مسیریابی عادی (پوشش کامل با ورود فعال در portalpublic.js)
 await pg.evaluate(()=>{window.dirRpc=async(fn,a)=>a&&a.o==='emptyorg'?[]:null;location.hash='#/emptyorg';});await pg.waitForTimeout(400);
 ok(await pg.$('.login')===null&&(await pg.evaluate(()=>document.body.textContent)).includes('پورتالی منتشر نکرده'),'سازمانِ بدون پورتال پیام «منتشر نکرده» می‌دهد، نه لاگین');
 await pg.evaluate(()=>{location.hash='#/nosuchorg';});await pg.waitForTimeout(400);
 ok(await pg.$('.pg-pub')===null,'شناسهٔ ناموجود به مسیریابی عادی برنامه برمی‌گردد');

 // ۸ز) فاز ۲: بلوک‌های اسلایدر/منو/نقشه/فایل در نمای عمومی (سازمان محلی)
 ok(await pg.evaluate(()=>['slider','menu','map','file'].every(t=>PORTAL_BLOCKS.some(x=>x[0]===t))),'بلوک‌های فاز ۲ (اسلایدر/منو/نقشه/فایل) در پالت هستند');
 const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
 await pg.evaluate((png)=>{
   DB.set('portal',[
     {id:'ph',home:true,title:'خانه',rows:[
       {cols:[{w:12,b:{t:'slider',slides:[{src:png,cap:'یک'},{src:png,cap:'دو'}]}}]},
       {cols:[{w:6,b:{t:'menu',items:[{pageId:'pa',label:'درباره'}]}},{w:6,b:{t:'file',name:'راهنما.txt',mime:'text/plain',data:'data:text/plain;base64,aGk='}}]},
       {cols:[{w:12,b:{t:'map',lat:35.7,lng:51.4,zoom:11,label:'تهران'}}]}]},
     {id:'pa',home:false,title:'درباره',rows:[{cols:[{w:12,b:{t:'text',text:'درباره'}}]}]}]);
   location.hash='#/x';location.hash='#/org-test-1';},PNG);
 await pg.waitForTimeout(600);
 ok(await pg.evaluate(()=>document.querySelectorAll('.pg-slider .swiper-slide').length===2),'اسلایدر با دو اسلاید رندر شد');
 ok(await pg.evaluate(()=>document.querySelectorAll('.pg-menu .pg-menu-link').length===1),'بلوک منو با یک لینک رندر شد');
 ok(await pg.evaluate(()=>!!document.querySelector('.pg-map')),'کادر نقشه موجود است');
 ok(await pg.evaluate(()=>{const a=[...document.querySelectorAll('a.btn')].find(x=>x.textContent.includes('دریافت فایل'));return a&&a.getAttribute('download')==='راهنما.txt';}),'بلوک فایل لینک دریافت دارد');

 // ۸ح) ذخیره/بارگذاری طراحی پورتال در zip با انتخاب صفحه‌ها
 const IMG='data:image/png;base64,'+'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='.repeat(1);
 const zres=await pg.evaluate(async(img)=>{
   const big=img+'A'.repeat(0); // تصویر کوچک؛ برای جدا شدن در media باید بزرگ‌تر از ۵۱۲ نویسه باشد
   const pad='data:image/png;base64,'+btoa(String.fromCharCode(...Array.from({length:900},(_,i)=>i%251)));
   DB.set('portal',[
     {id:'z1',home:true,title:'خانهٔ zip',blocks:[{id:'b1',t:'image',src:pad,alt:'لوگو'},{id:'b2',t:'link',pageId:'z2',label:'برو'}],layout:[{t:'row',cols:[{w:6,wt:6,wm:12,items:[{t:'f',id:'b1'}]},{w:6,wt:12,wm:12,items:[{t:'f',id:'b2'}]}]}]},
     {id:'z2',home:false,title:'دوم',blocks:[{id:'b3',t:'text',text:'متن دوم'}],layout:[{t:'f',id:'b3'}]},
     {id:'z3',home:false,title:'سوم',blocks:[],layout:[]}]);
   const blob=await portalExportZip(['z1','z2']);const files=await zipRead(await blob.arrayBuffer());
   const man=JSON.parse(new TextDecoder().decode(files['portal.json']));
   const p1=JSON.parse(new TextDecoder().decode(files['pages/z1.json']));
   const mediaPath=Object.keys(files).find(n=>n.startsWith('media/'));
   // بارگذاری: حذف محلی و درون‌ریزی دوباره
   const file=new File([blob],'p.zip',{type:'application/zip'});const pkg=await portalImportParse(file);
   DB.set('portal',[{id:'keep',home:true,title:'موجود',blocks:[],layout:[]}]);
   const n1=portalImportApply(pkg,['z1'],'copy');
   const after1=portalPages();const cp=after1.find(p=>p.title==='خانهٔ zip');
   const n2=portalImportApply(pkg,['z1','z2'],'replace');const after2=portalPages();
   const r1=after2.find(p=>p.id==='z1');
   return {names:Object.keys(files).sort(),manPages:man.pages.map(x=>x.id),hasZ3:!!files['pages/z3.json'],ref:p1.blocks[0].src,media:!!mediaPath,
     pkgN:pkg.pages.length,n1,cpId:cp&&cp.id,cpImg:cp&&cp.blocks[0].src===pad,cpHome:cp&&cp.home,cpLink:cp&&cp.blocks[1].pageId,
     n2,cnt2:after2.length,homes:after2.filter(p=>p.home).map(p=>p.id),r1img:r1&&r1.blocks[0].src===pad,r1w:r1&&r1.layout[0].cols[1].wt};},IMG);
 ok(JSON.stringify(zres.manPages)==='["z1","z2"]'&&!zres.hasZ3&&zres.names.includes('README.txt'),'zip فقط صفحه‌های انتخاب‌شده را دارد (portal.json + pages/ + README)');
 ok(zres.media&&/^zipmedia:media\//.test(zres.ref),'تصویر data:base64 به‌صورت فایل جدا در media/ ذخیره شد');
 ok(zres.pkgN===2,'خواندن zip دو صفحه را برگرداند');
 ok(zres.n1===1&&zres.cpId&&zres.cpId!=='z1'&&zres.cpImg&&zres.cpHome===false,'بارگذاری «رونوشت»: شناسهٔ تازه، تصویر بازگردانده‌شده، صفحهٔ پیش‌فرضِ موجود حفظ شد');
 ok(zres.cpLink==='z2','در رونوشتِ تک‌صفحه، لینک به صفحهٔ واردنشده دست نخورد');
 ok(zres.n2===2&&zres.r1img&&zres.r1w===12&&zres.homes.length===1&&zres.homes[0]==='keep','بارگذاری «جایگزینی»: صفحه‌ها با عرض ستون‌ها و رسانه وارد شدند و فقط یک صفحهٔ پیش‌فرض ماند');
 // گفتگوهای انتخاب صفحه
 await pg.evaluate(()=>{location.hash='#/x';location.hash='#/portal';});await pg.waitForTimeout(300);
 await pg.evaluate(()=>document.querySelector('.pg-exp').click());await pg.waitForTimeout(200);
 const ex=await pg.evaluate(()=>({n:document.querySelectorAll('dialog.dlg .pg-pk input[type=checkbox]').length,all:[...document.querySelectorAll('dialog.dlg .pg-pk input')].every(c=>c.checked)}));
 ok(ex.n===await pg.evaluate(()=>portalPages().length)&&ex.all,'گفتگوی ذخیره: فهرست صفحه‌ها با انتخاب پیش‌فرض همه');
 const dl=await pg.evaluate(async()=>{window.__dl=null;window.download=(n,blob)=>{window.__dl={n,size:blob.size};};
   const d=document.querySelector('dialog.dlg');const cs=[...d.querySelectorAll('.pg-pk input')];cs.forEach((c,i)=>{c.checked=i===0;c.dispatchEvent(new Event('change'));});
   d.querySelector('.pg-expgo').click();for(let i=0;i<40&&!window.__dl;i++)await new Promise(r=>setTimeout(r,50));return window.__dl;});
 ok(dl&&/^portal-.*\.zip$/.test(dl.n)&&dl.size>100,'ذخیرهٔ zip از گفتگو با یک صفحهٔ انتخاب‌شده ('+(dl&&dl.n)+')');
 const imp=await pg.evaluate(async()=>{const blob=await portalExportZip(portalPages().map(p=>p.id));portalImportDialog(await portalImportParse(new File([blob],'a.zip')));
   const d=document.querySelector('dialog.dlg');return {n:d.querySelectorAll('.pg-pk').length,ex:d.querySelectorAll('.pg-exists').length,mode:!!d.querySelector('select')};});
 ok(imp.n>0&&imp.ex===imp.n&&imp.mode,'گفتگوی بارگذاری: انتخاب صفحه‌ها، نشانهٔ «موجود است» و شیوهٔ بارگذاری');
 await pg.evaluate(()=>{const d=document.querySelector('dialog.dlg');[...d.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='انصراف').click();});

 // ۹) تغییر عرض ستون در فرم‌ساز (الزام ۳): گریپ در ردیف چیدمان فرم
 await pg.evaluate(()=>{DB.set('auth',{on:false});if(typeof fdSetOn==='function')fdSetOn(true);
   Store.forms=[{id:'f1',title:'فرم آزمون',fields:[{id:'a1',type:'text',label:'الف'},{id:'b1',type:'text',label:'ب'}],
   layout:[{t:'row',cols:[{w:6,items:[{t:'f',id:'a1'}]},{w:6,items:[{t:'f',id:'b1'}]}]}]}];location.hash='#/builder/f1';});
 await pg.waitForTimeout(500);
 ok(await pg.$('.fd-canvas')!==null,'طراح فرم باز شد');
 ok(await pg.evaluate(()=>document.querySelectorAll('.fd-row .fd-resize-i').length===2&&document.querySelectorAll('.fd-bpsw button').length===3),'فرم‌ساز: گریپ مستقل برای هر ستون و سوییچ سه اندازهٔ دستگاه');

 ok(errs.length===0,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await pg.screenshot({path:path.join(SHOTS,'portal.png')}).catch(()=>{});
 await b.close();app.close();
})();
