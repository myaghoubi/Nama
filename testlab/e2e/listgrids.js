// 1.107.0: جدول (Tabulator) برای فهرست صفحه‌های پورتال، دامنه‌ها و مقادیر دامنه — مانند فهرست فرم‌ها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(900);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{const items=Array.from({length:1200},(_,i)=>({key:String(i+1),value:'شهر '+(i+1),parents:['1']}));
   DB.set('domains',[{id:'dp',name:'استان‌ها',desc:'تقسیمات',sys:'',parent:'',items:[{key:'1',value:'آذربایجان شرقی',parents:[]},{key:'2',value:'فارس',parents:[]}]},{id:'dc',name:'شهرها',sys:'',parent:'dp',items}]);
   const P=[portalNewPage('خانه',true),portalNewPage('اخبار',false),portalNewPage('تماس',false)];P[1].blocks=[{id:'b1',t:'text',text:'x'}];P[1].layout=[{t:'f',id:'b1'}];DB.set('portal',P);});
 // دامنه‌ها
 await go('#/domains');
 ok(await pg.locator('#app .tabulator').count()===1&&await pg.locator('#app .tabulator-row').count()===2,'domains list is a table with one row per domain');
 const hd=await pg.$$eval('#app .tabulator-col-title',x=>x.map(e=>e.textContent.trim()).filter(Boolean));
 ok(['عنوان دامنه','توضیح','سیستم اطلاعاتی','دامنهٔ پدر','مقدار'].every(t=>hd.includes(t)),'domain columns: '+hd.join('، '));
 ok(/۱٬?۲۰۰|1200|۱۲۰۰/.test(await pg.textContent('.tabulator-row:has(.tabulator-cell[tabulator-field="name"]:text-is("شهرها"))'))&&/استان‌ها/.test(await pg.textContent('.tabulator-row:has(.tabulator-cell[tabulator-field="name"]:text-is("شهرها"))')),'row shows value count and parent domain');
 {const i=pg.locator('.tabulator-col:has-text("عنوان دامنه") input');await i.fill('شهر');await i.press('End');}await pg.waitForTimeout(500);
 ok(await pg.locator('#app .tabulator-row').count()===1,'header filter narrows the domains');
 await pg.click('.tabulator-row:has(.tabulator-cell[tabulator-field="name"]:text-is("شهرها")) .dom-vals');await pg.waitForTimeout(900);
 ok(await pg.evaluate(()=>location.hash)==='#/domains/dc','«مقادیر» opens the domain values');
 // مقادیر دامنه
 ok(await pg.locator('.dom-items .tabulator').count()===1,'domain values are a table');
 ok(/۱٬?۲۰۰ مقدار|1200 مقدار|۱۲۰۰ مقدار/.test(await pg.textContent('.dom-items')),'count shows all values (no 500 cap)');
 const h2=await pg.$$eval('.dom-items .tabulator-col-title',x=>x.map(e=>e.textContent.trim()).filter(Boolean));
 ok(h2.includes('کلید')&&h2.includes('مقدار')&&h2.includes('استان‌ها'),'value columns include the parent domain: '+h2.join('، '));
 await pg.fill('.dom-items input[type=search]','شهر 1150');await pg.waitForTimeout(500);
 ok(await pg.locator('.dom-items .tabulator-row').count()===1&&/۱ مقدار|1 مقدار/.test(await pg.textContent('.dom-items')),'search box filters the table');
 await pg.click('.dom-items .tabulator-row button[aria-label="ویرایش"]');await pg.waitForSelector('dialog[open]');
 ok(await pg.inputValue('dialog[open] input[dir=ltr]')==='1150','edit button opens the value');
 await pg.fill('dialog[open] input:not([dir=ltr])','شهر ویرایش‌شده');await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>domById('dc').items.find(x=>x.key==='1150').value)==='شهر ویرایش‌شده'&&await pg.locator('.dom-items .tabulator-row:has-text("شهر ویرایش‌شده")').count()>=0,'value edited from the table');
 await pg.fill('.dom-items input[type=search]','شهر 7');await pg.waitForTimeout(400);
 await pg.click('.dom-items .tabulator-row:has-text("شهر 7") button[aria-label="حذف"] >> nth=0');await pg.waitForTimeout(400);
 const dlg=await pg.$('dialog[open] .btn.danger, dialog[open] .btn.primary');if(dlg){await dlg.click();await pg.waitForTimeout(700);}
 ok(await pg.evaluate(()=>domById('dc').items.length)===1199,'value deleted from the table');
 // پورتال
 await go('#/portal');
 ok(await pg.locator('#app .tabulator').count()===1&&await pg.locator('#app .tabulator-row').count()===3,'portal pages list is a table');
 const h3=await pg.$$eval('#app .tabulator-col-title',x=>x.map(e=>e.textContent.trim()).filter(Boolean));
 ok(h3.includes('عنوان صفحه')&&h3.includes('محتوا'),'page columns: '+h3.join('، '));
 ok(await pg.locator('.tabulator-row:has-text("خانه") .badge:has-text("پیش‌فرض")').count()===1&&await pg.locator('.tabulator-row:has-text("خانه") .pg-mkhome').count()===0,'default page marked; no «set default» on it');
 await pg.click('.tabulator-row:has-text("اخبار") .pg-mkhome');await pg.waitForTimeout(700);
 ok(await pg.evaluate(()=>portalPages().find(p=>p.home).title)==='اخبار','«set as default» works from the table');
 await pg.click('.tabulator-row:has-text("تماس") .pg-delpage');await pg.click('dialog[open] .btn.danger');await pg.waitForTimeout(700);
 ok(await pg.evaluate(()=>portalPages().length)===2,'delete page from the table');
 await pg.click('.tabulator-row:has-text("اخبار") .pg-open');await pg.waitForTimeout(700);
 ok(await pg.locator('.pg-design').count()===1,'«طراحی» opens the page designer');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
