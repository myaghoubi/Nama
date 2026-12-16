// پورتال سازمان (1.75.0): مدل داده، صفحهٔ منو، طراح چیدمان (شبکهٔ ۱۲ + تغییر عرض ستون با کشیدن)، بلوک‌ها، مسیر عمومی، تغییر عرض ستون در فرم‌ساز
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(400);

 // ۱) منو و مسیر
 ok(await pg.evaluate(()=>MENU.some(m=>m[0]==='portal')&&allowedRoute('portal')),'منوی «پورتال سازمان» موجود و مجاز است');

 // ۲) مدل داده
 const dm=await pg.evaluate(()=>{const r3=portalNewRow(3),r4=portalNewRow(4),r2=portalNewRow(2);
   return {w3:r3.cols.map(c=>c.w),s3:r3.cols.reduce((a,c)=>a+c.w,0),s4:r4.cols.reduce((a,c)=>a+c.w,0),w2:r2.cols.map(c=>c.w),home:portalNewPage('x',true).home};});
 ok(JSON.stringify(dm.w3)==='[4,4,4]'&&dm.s3===12&&dm.s4===12&&JSON.stringify(dm.w2)==='[6,6]','portalNewRow: عرض‌ها مجموعاً ۱۲ و تقسیم مساوی');
 ok(dm.home===true,'portalNewPage(home) پرچم صفحهٔ پیش‌فرض را می‌گذارد');

 // ۳) پاکسازی HTML متن پیشرفته
 const safe=await pg.evaluate(()=>portalSafeHtml('<p onclick="x()">سلام<script>alert(1)<\/script></p><b>تاکید</b>'));
 ok(!/script/i.test(safe)&&!/onclick/i.test(safe)&&/سلام/.test(safe)&&/<b>تاکید/.test(safe),'portalSafeHtml اسکریپت و onclick را حذف و متن سالم را نگه می‌دارد');

 // ۴) صفحهٔ منو + افزودن صفحه → باز شدن طراح
 await pg.evaluate(()=>{DB.set('portal',[]);location.hash='#/portal';});await pg.waitForTimeout(250);
 // دکمهٔ شناور (.fab) هنگام نمایش به نوار پایین صفحه منتقل و به .btn.primary تبدیل می‌شود
 ok(await pg.evaluate(()=>[...document.querySelectorAll('.fbar .btn,.btn')].some(b=>b.textContent.includes('صفحهٔ جدید'))),'صفحهٔ پورتال دکمهٔ افزودن صفحه را دارد');
 await pg.evaluate(()=>{const b=[...document.querySelectorAll('.fbar .btn,.btn')].find(x=>x.textContent.includes('صفحهٔ جدید'));b&&b.click();});await pg.waitForTimeout(300);
 ok(await pg.$('.pg-canvas')!==null&&await pg.$('.pg-design')!==null,'افزودن صفحه، طراح چیدمان را باز می‌کند');
 ok(await pg.evaluate(()=>portalPages().length===1&&portalPages()[0].home===true),'اولین صفحه ساخته و صفحهٔ پیش‌فرض شد');

 // ۵) افزودن ردیف ۲ ستونه + گریپ تغییر عرض
 await pg.evaluate(()=>{const btns=[...document.querySelectorAll('.pg-addrow .btn')];const b=btns.find(x=>x.textContent.includes('۲'));b&&b.click();});
 await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>document.querySelectorAll('.pg-row-edit .pg-col').length===2),'ردیف ۲ ستونه افزوده شد');
 ok(await pg.evaluate(()=>document.querySelectorAll('.pg-row-edit .pg-resize').length===1),'گریپ تغییر عرض بین دو ستون موجود است');

 // ۶) افزودن بلوک متن ساده و ذخیره
 await pg.evaluate(()=>{const b=[...document.querySelectorAll('.pg-pick-btns .btn')].find(x=>x.textContent.includes('متن ساده'));b&&b.click();});
 await pg.waitForTimeout(200);
 await pg.fill('dialog.dlg textarea','سلام پورتال');
 await pg.evaluate(()=>{const d=document.querySelector('dialog.dlg');const b=[...d.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='ذخیره');b&&b.click();});
 await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>{const p=portalPages()[0],c=p.rows[0].cols[0].b;return c&&c.t==='text'&&c.text==='سلام پورتال';}),'بلوک متن ساده ذخیره شد');

 // ۷) تغییر عرض ستون با کشیدن (در طراح پورتال)
 const before=await pg.evaluate(()=>portalPages()[0].rows[0].cols.map(c=>c.w));
 const bb=await pg.$eval('.pg-row-edit .pg-resize',el=>{const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
 await pg.mouse.move(bb.x,bb.y);await pg.mouse.down();await pg.mouse.move(bb.x-160,bb.y,{steps:8});await pg.mouse.up();
 await pg.waitForTimeout(200);
 const after=await pg.evaluate(()=>portalPages()[0].rows[0].cols.map(c=>c.w));
 ok(JSON.stringify(after)!==JSON.stringify(before)&&after[0]+after[1]===12&&after[0]>=1&&after[1]>=1,'کشیدن مرز، عرض ستون‌ها را تغییر داد و مجموع ۱۲ ماند ('+before+'→'+after+')');

 // ۸) مسیر عمومی #/<شناسهٔ‌سازمان> (بدون ورود)
 await pg.evaluate(()=>{orgPut({id:'org-test-1',name:'سازمان آزمون',dev:false});
   DB.set('portal',[{id:'ph',home:true,title:'خانه',rows:[{cols:[{w:12,b:{t:'text',text:'به پورتال خوش آمدید'}}]}]},
     {id:'pa',home:false,title:'درباره',rows:[{cols:[{w:12,b:{t:'text',text:'صفحهٔ درباره ما'}}]}]}]);});
 await pg.evaluate(()=>location.hash='#/org-test-1');await pg.waitForTimeout(300);
 ok(await pg.$('.pg-pub')!==null,'مسیر عمومی سازمان، پورتال را نمایش می‌دهد');
 ok(await pg.$('.login')===null,'در نمای عمومی فرم ورود نمایش داده نمی‌شود');
 ok((await pg.evaluate(()=>document.querySelector('.pg-pub').textContent)).includes('خوش آمدید'),'صفحهٔ پیش‌فرض (خانه) نمایش داده می‌شود');
 ok((await pg.evaluate(()=>document.body.textContent)).includes('ورود به سیستم'),'دکمهٔ ورود به سیستم در نوار بالا هست');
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
 // سازمان بدون پورتال → پیام «یافت نشد»، نه لاگین
 await pg.evaluate((oid)=>{window.dirRpc=async()=>null;location.hash='#/'+oid+'x';location.hash='#/'+oid;},UUID);
 await pg.evaluate(()=>{const o='87654321-4321-4321-8321-ba0987654321';window.dirRpc=async()=>null;location.hash='#/'+o;});
 await pg.waitForTimeout(400);
 ok(await pg.$('.login')===null&&(await pg.evaluate(()=>document.body.textContent)).includes('یافت نشد'),'سازمان بدون پورتال پیام «یافت نشد» می‌دهد، نه لاگین');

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

 // ۹) تغییر عرض ستون در فرم‌ساز (الزام ۳): گریپ در ردیف چیدمان فرم
 await pg.evaluate(()=>{DB.set('auth',{on:false});if(typeof fdSetOn==='function')fdSetOn(true);
   Store.forms=[{id:'f1',title:'فرم آزمون',fields:[{id:'a1',type:'text',label:'الف'},{id:'b1',type:'text',label:'ب'}],
   layout:[{t:'row',cols:[{w:6,items:[{t:'f',id:'a1'}]},{w:6,items:[{t:'f',id:'b1'}]}]}]}];location.hash='#/builder/f1';});
 await pg.waitForTimeout(500);
 ok(await pg.$('.fd-canvas')!==null,'طراح فرم باز شد');
 ok(await pg.evaluate(()=>document.querySelectorAll('.fd-row .fd-resize').length===1),'گریپ تغییر عرض ستون در فرم‌ساز موجود است');

 ok(errs.length===0,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.join(' | '):''));
 await pg.screenshot({path:path.join(SHOTS,'portal.png')}).catch(()=>{});
 await b.close();app.close();
})();
