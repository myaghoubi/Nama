// 1.101.0: محتوای پیوندی پورتال — هر محتوا می‌تواند دادهٔ محتواهای هم‌نوع صفحه‌های دیگر را هم نشان دهد (یک‌جا ذخیره، چندجا نمایش)،
// با چند مبدأ، دادهٔ خودِ مقصد کنار بقیه و ترتیب قابل تنظیم؛ تغییر در مبدأ بی‌درنگ در مقصد دیده می‌شود؛ حلقه ممکن نیست.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());await ctx.route('**/rest/v1/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{
   const A=portalNewPage('صفحهٔ الف',true),B=portalNewPage('صفحهٔ ب',false),C=portalNewPage('صفحهٔ ج',false);A.id='pA';B.id='pB';C.id='pC';
   const add=(P,blk)=>{P.blocks.push(blk);P.layout.push({t:'f',id:blk.id});};
   add(A,{id:'mA',t:'menu',items:[{label:'الف۱',pageId:'pA'},{label:'الف۲',pageId:'pB'}]});add(A,{id:'tA',t:'text',text:'متن صفحهٔ الف'});
   add(C,{id:'tC',t:'text',text:'متن صفحهٔ ج'});add(C,{id:'mC',t:'menu',items:[{label:'ج۱',pageId:'pC'}]});
   add(B,{id:'mB',t:'menu',items:[{label:'ب۱',pageId:'pB'}]});add(B,{id:'tB',t:'text',text:''});add(B,{id:'iB',t:'image',src:'',alt:''});
   portalSave([A,B,C]);portalDesigner(portalPage('pB'),[]);});
 await pg.waitForSelector('.fd-link');
 // ---- ۱) پنجرهٔ اتصال: فقط موارد هم‌نوع از صفحه‌های دیگر ----
 const iMenu=await pg.$$eval('.fd-bar',a=>a.findIndex(x=>/منو/.test(x.textContent)));
 await pg.click(`.fd-bar >> nth=${iMenu} >> .fd-link`);await pg.waitForSelector('.pg-lnkdlg');
 const cands=await pg.$$eval('.pg-lnk-c input',a=>a.map(x=>x.value));
 ok(cands.sort().join()==='pA:mA,pC:mC','پنجرهٔ اتصال فقط منوهای صفحه‌های دیگر را نشان می‌دهد ('+cands.join('، ')+')');
 await pg.check('.pg-lnk-c input[value="pA:mA"]');await pg.check('.pg-lnk-c input[value="pC:mC"]');
 let rows=await pg.$$eval('.pg-lnk-row',a=>a.map(x=>x.dataset.k));ok(rows.join()==='pA:mA,pC:mC,self','ترتیب پیش‌فرض: مبدأها به ترتیب انتخاب و «داده‌های همین مورد» در پایان');
 await pg.click('.pg-lnk-row[data-k="self"] .pg-lnk-up');await pg.click('.pg-lnk-row[data-k="self"] .pg-lnk-up');
 rows=await pg.$$eval('.pg-lnk-row',a=>a.map(x=>x.dataset.k));ok(rows.join()==='self,pA:mA,pC:mC','ترتیب با دکمه‌های بالا/پایین تغییر می‌کند');
 await pg.click('.pg-lnk-ok');await pg.waitForTimeout(250);
 const lnk=await pg.evaluate(()=>portalPage('pB').blocks.find(x=>x.id==='mB').lnk);ok(lnk&&lnk.seq.join()==='self,pA:mA,pC:mC','اتصال روی محتوای مقصد ذخیره شد (فقط ارجاع، نه رونوشت داده)');
 ok(await pg.evaluate(()=>{const m=portalPage('pB').blocks.find(x=>x.id==='mB');return m.items.length===1;}),'دادهٔ مقصد دست نخورد (رونوشتی از منوهای دیگر ساخته نشد)');
 ok(/🔗/.test(await pg.textContent(`.fd-bar >> nth=${iMenu}`)),'نوار محتوا در بوم نشانهٔ پیوند و تعداد مبدأها را دارد');
 // ---- ۲) متن: چند مبدأ زیر هم؛ دادهٔ خالی خودش نمایش داده نمی‌شود ----
 await pg.evaluate(()=>{const all=portalPages();all.find(p=>p.id==='pB').blocks.find(x=>x.id==='tB').lnk={seq:['pC:tC','self','pA:tA']};portalSave(all);});
 // ---- ۳) نمای عمومی ----
 await pg.evaluate(()=>{location.hash='#/site/pB';});await pg.waitForSelector('.pg-page');await pg.waitForTimeout(300);
 const v1=await pg.evaluate(()=>({menu:[...document.querySelectorAll('.pg-page .pg-menu a, .pg-page .pg-menu button, .pg-page .pg-menu li')].map(x=>x.textContent.trim()).filter(Boolean),
   texts:[...document.querySelectorAll('.pg-page .pg-lnk-stack .pg-text')].map(x=>x.textContent.trim())}));
 const menuTxt=await pg.evaluate(()=>{const blk=[...document.querySelectorAll('.pg-page .pg-blk')].find(x=>/ب۱/.test(x.textContent));return blk?blk.innerText:'';});
 const order=['ب۱','الف۱','الف۲','ج۱'].map(t=>menuTxt.indexOf(t));
 ok(order.every(x=>x>=0)&&order.every((x,i)=>!i||x>order[i-1]),'منوی مقصد اقلام خودش و دو منوی دیگر را به ترتیب تنظیم‌شده نشان می‌دهد');
 ok(v1.texts.join('|')==='متن صفحهٔ ج|متن صفحهٔ الف','متن: دو مبدأ به ترتیب تنظیم‌شده زیر هم (متن خالیِ خودِ مقصد نمایش داده نمی‌شود)');
 // ---- ۴) تغییر در مبدأ ⇒ تغییر در مقصد ----
 await pg.evaluate(()=>{const all=portalPages();const m=all.find(p=>p.id==='pA').blocks.find(x=>x.id==='mA');m.items.push({label:'الف۳',pageId:'pC'});all.find(p=>p.id==='pA').blocks.find(x=>x.id==='tA').text='متن تازهٔ الف';portalSave(all);location.hash='#/site/pC';});
 await pg.waitForTimeout(200);await pg.evaluate(()=>{location.hash='#/site/pB';});await pg.waitForTimeout(400);
 const menu2=await pg.evaluate(()=>{const blk=[...document.querySelectorAll('.pg-page .pg-blk')].find(x=>/ب۱/.test(x.textContent));return blk?blk.innerText:'';});
 ok(/الف۳/.test(menu2)&&/متن تازهٔ الف/.test(await pg.textContent('.pg-page')),'ویرایش منو و متن در صفحهٔ «الف» بی‌درنگ در صفحهٔ «ب» دیده می‌شود');
 // دادهٔ خود مقصد هم کنار بقیه
 await pg.evaluate(()=>{const all=portalPages();all.find(p=>p.id==='pB').blocks.find(x=>x.id==='tB').text='متن خودِ ب';portalSave(all);location.hash='#/site/pC';});await pg.waitForTimeout(150);
 await pg.evaluate(()=>{location.hash='#/site/pB';});await pg.waitForTimeout(400);
 const t3=await pg.$$eval('.pg-page .pg-lnk-stack .pg-text',a=>a.map(x=>x.textContent.trim()));ok(t3.join('|')==='متن صفحهٔ ج|متن خودِ ب|متن تازهٔ الف','دادهٔ ثبت‌شده در خود مقصد هم در جای تنظیم‌شده کنار بقیه دیده می‌شود');
 // ---- ۵) جلوگیری از حلقه ----
 const cyc=await pg.evaluate(()=>{const A=portalPage('pA').blocks.find(x=>x.id==='mA');return pgLinkCandidates(A).find(c=>c.key==='pB:mB').cycle;});
 ok(cyc===true,'منوی «الف» نمی‌تواند به منوی «ب» وصل شود چون «ب» خودش «الف» را نشان می‌دهد (حلقه)');
 const cycR=await pg.evaluate(()=>{const all=portalPages();all.find(p=>p.id==='pA').blocks.find(x=>x.id==='mA').lnk={seq:['self','pB:mB']};portalSave(all);
   const el=pgLinkedEl(portalPage('pB').blocks.find(x=>x.id==='mB'),{nav:()=>{}});const t=el.innerText;const a=all.find(p=>p.id==='pA').blocks.find(x=>x.id==='mA');delete a.lnk;portalSave(all);return (t.match(/الف۱/g)||[]).length;});
 ok(cycR===1,'حتی با حلقهٔ ساخته‌شده از بیرون، نمایش متوقف نمی‌شود و داده تکرار نمی‌شود');
 // ---- ۶) مبدأ حذف‌شده ----
 const del=await pg.evaluate(()=>{const all=portalPages();const C=all.find(p=>p.id==='pC');C.blocks=C.blocks.filter(x=>x.id!=='tC');C.layout=C.layout.filter(n=>n.id!=='tC');portalSave(all);
   const el=pgLinkedEl(portalPage('pB').blocks.find(x=>x.id==='tB'),{nav:()=>{}});return [...el.querySelectorAll('.pg-text')].map(x=>x.textContent).join('|');});
 ok(del==='متن خودِ ب|متن تازهٔ الف','مبدأ حذف‌شده بی‌خطا نادیده گرفته می‌شود');
 // ---- ۷) نمای عمومیِ راه‌دور (دستگاه غیرعضو؛ آینهٔ منتشرشده) ----
 const remote=await pg.evaluate(async()=>{const pages=JSON.parse(JSON.stringify(portalPages()));window.dirRpc=async(fn)=>fn==='fb_portal_get'?pages:null;
   location.hash='#/acme/pB';await new Promise(r=>setTimeout(r,800));const blk=[...document.querySelectorAll('.pg-page .pg-blk')].find(x=>/ب۱/.test(x.textContent));return blk?blk.innerText:'';});
 ok(/الف۳/.test(remote)&&/ج۱/.test(remote),'پورتال عمومی منتشرشده (دستگاه غیرعضو) هم دادهٔ پیوندی را نشان می‌دهد');
 // ---- ۸) قطع اتصال ----
 await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(600);await pg.evaluate(()=>portalDesigner(portalPage('pB'),[]));await pg.waitForSelector('.fd-link');
 const iM2=await pg.$$eval('.fd-bar',a=>a.findIndex(x=>/منو/.test(x.textContent)));await pg.click(`.fd-bar >> nth=${iM2} >> .fd-link`);await pg.waitForSelector('.pg-lnkdlg');
 await pg.click('dialog[open] .btn >> text=قطع همهٔ اتصال‌ها');await pg.waitForTimeout(250);
 ok(await pg.evaluate(()=>!portalPage('pB').blocks.find(x=>x.id==='mB').lnk),'«قطع همهٔ اتصال‌ها» پیوند را برمی‌دارد');
 await pg.waitForTimeout(300);ok(await pg.evaluate(()=>{const bs=[...document.querySelectorAll('.fd-link')];return bs.length>0&&bs.every(b=>{const v=b.querySelector('svg[data-name="link-2"]');return v&&v.getBoundingClientRect().width>0;});}),'دکمهٔ «دادهٔ موارد هم‌نوع» نماد دارد (link-2)');
 await pg.screenshot({path:path.join(SHOTS,'pglink.png')});
 ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
 await b.close();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exit(1);});
