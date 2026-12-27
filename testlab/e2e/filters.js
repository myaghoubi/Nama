// فیلترهای اطلاعاتی: منو، ساخت فیلتر روی فرم/گزارش، کنترل‌ها (دو کادر، نوار دو دستگیره، چندانتخابی، بله/خیر، بازهٔ تاریخ، متن)، پیش‌نمایش با شمارش، ذخیره و وابستگی
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const SH=process.env.SHOTS;
 const pg=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   Store.forms=[{id:'fP',title:'درخواست خرید',fields:[{id:'amt',label:'مبلغ',type:'number'},{id:'cat',label:'دسته',type:'select',options:['اداری','فنی','رفاهی']},
     {id:'urg',label:'فوری',type:'boolean'},{id:'dt',label:'تاریخ',type:'jdate'},{id:'ttl',label:'عنوان',type:'text'},{id:'pic',label:'تصویر',type:'file'}]}];
   const R=Store.records;R.fP=[[100,'اداری',true,'1405-01-10','خرید کاغذ'],[250,'فنی',false,'1405-02-05','لپ‌تاپ'],[400,'فنی',true,'1405-03-01','سرور'],[50,'رفاهی',false,'1405-03-15','میوه'],[320,'اداری',false,'1405-04-02','میز']]
     .map((a,i)=>({id:'r'+i,createdAt:Date.now()-i*864e5,data:{amt:a[0],cat:a[1],urg:a[2],dt:a[3],ttl:a[4]}}));Store.records=R;
   DB.set('reports',[{id:'rp1',title:'خرید به تفکیک دسته',v:2,base:'fP',joins:[],filters:[],comb:'and',dims:[{col:'t0.cat'}],measures:[{agg:'sum',col:'t0.amt'}],cols:[],chart:'bar'}]);
   location.hash='#/';route();});
 // منو
 const menu=await pg.evaluate(()=>{buildDrawer();const a=[...document.querySelectorAll('#drawer a.dr-item')].map(x=>x.getAttribute('href'));const i=a.indexOf('#/forms');return a.slice(i,i+3);});
 ok(menu.join()==='#/forms,#/filters,#/cards','two new menu items right under «مدیریت فرم‌ها»');
 ok(await pg.evaluate(()=>{const t=h=>document.querySelector(`#drawer a.dr-item[href="${h}"]`).textContent.trim();return t('#/filters')==='فیلترهای اطلاعاتی'&&t('#/cards')==='کارت‌های اطلاعاتی';}),'menu titles: «فیلترهای اطلاعاتی» and «کارت‌های اطلاعاتی»');
 await pg.evaluate(()=>{location.hash='#/cards';});await pg.waitForTimeout(200);ok(await pg.evaluate(()=>/کارت‌های نمایش اطلاعات/.test(document.querySelector('#app').innerText)),'cards page opens');
 await pg.evaluate(()=>{location.hash='#/filters';});await pg.waitForSelector('text=هنوز فیلتری تعریف نشده است');
 await pg.click('text=فیلتر تازه');await pg.waitForSelector('.flt-edit');
 await pg.fill('.flt-cfg input[type=text]','فیلتر خرید');
 const sels=()=>pg.locator('.flt-cfg select');
 await sels().nth(1).selectOption('fP');
 const addOpts=await pg.evaluate(()=>[...document.querySelectorAll('.flt-cfg select')].pop().textContent);
 ok(/مبلغ/.test(addOpts)&&/دسته/.test(addOpts)&&/تاریخ ثبت/.test(addOpts)&&!/تصویر/.test(addOpts),'filterable fields listed (file field excluded, «تاریخ ثبت» included)');
 const add=async k=>{await pg.locator('.flt-cfg select').last().selectOption(k);await pg.waitForTimeout(80);};
 for(const k of ['amt','cat','urg','dt','ttl'])await add(k);
 const ctls=await pg.evaluate(()=>[...document.querySelectorAll('.flt-item')].map(x=>[...x.querySelector('.flt-row select').options].map(o=>o.value).join('/')+'='+x.querySelector('.flt-row select').value));
 console.log(JSON.stringify(ctls));
 ok(ctls[0]==='minmax/slider=minmax'&&ctls[1]==='multi/chips/single=multi'&&ctls[2]==='bool=bool'&&ctls[3]==='daterange=daterange'&&ctls[4]==='text=text','value methods offered per field type (number: two boxes or two-handle slider; options: multi/chips/single; …)');
 const count=()=>pg.evaluate(()=>document.querySelector('.flt-count').textContent);
 ok(/۵ از ۵/.test(await count()),'preview counts all records with empty values');
 // دو کادر: ۲۰۰ تا ۴۰۰
 const mm=pg.locator('.flt-prev .flt-minmax input');await mm.nth(0).fill('200');await mm.nth(1).fill('400');
 ok(/۳ از ۵/.test(await count()),'number min/max narrows the preview count');
 // چندانتخابی: فنی
 await pg.locator('.flt-prev .flt-multi label:has-text("فنی")').click();ok(/۲ از ۵/.test(await count()),'multi-select option narrows further');
 await pg.locator('.flt-prev .flt-bool button:has-text("بله")').click();ok(/۱ از ۵/.test(await count()),'boolean yes/no');
 { // 1.44.0: چک‌باکس ⇐ دکمهٔ روشن/خاموش (گوشهٔ ۸px)، رادیویی ⇐ دکمهٔ کاملاً گرد
   const st=await pg.evaluate(()=>{const t=document.querySelector('.flt-prev .flt-multi .flt-tog'),p=document.querySelector('.flt-prev .flt-bool .flt-pill');
     return {tog:!!t&&getComputedStyle(t).borderRadius,on:document.querySelector('.flt-prev .flt-tog.on')?.textContent,pill:!!p&&getComputedStyle(p).borderRadius,pon:document.querySelector('.flt-prev .flt-bool .flt-pill.on')?.textContent,cb:document.querySelectorAll('.flt-prev input[type=checkbox]').length&&getComputedStyle(document.querySelector('.flt-prev .flt-tog input')).opacity};});
   console.log(JSON.stringify(st));
   ok(st.tog==='8px'&&/فنی/.test(st.on||'')&&st.cb==='0','checkboxes shown as on/off toggle buttons');
   ok(/999px|9\.?\d*e\+?\d+px/.test(st.pill)&&st.pon==='بله','radio choices shown as fully rounded buttons');
 }
 await pg.click('.flt-prev button:has-text("پاک کردن مقادیر")');ok(/۵ از ۵/.test(await count()),'reset clears all values');
 // نوار دو دستگیره
 await pg.locator('.flt-item').nth(0).locator('.flt-row select').selectOption('slider');await pg.waitForTimeout(100);
 const sl=await pg.evaluate(()=>{const r=[...document.querySelectorAll('.flt-prev .flt-slider input[type=range]')];const auto=document.querySelector('.flt-item .flt-opt').textContent;return {n:r.length,min:r[0]&&r[0].min,max:r[0]&&r[0].max,auto};});
 console.log(JSON.stringify(sl));ok(sl.n===2&&sl.min==='50'&&sl.max==='400'&&/۵۰ تا ۴۰۰/.test(sl.auto),'two-handle slider with bounds taken from the data (50–400)');
 await pg.evaluate(()=>{const [a,b]=document.querySelectorAll('.flt-prev .flt-slider input[type=range]');a.value=100;a.dispatchEvent(new Event('input'));b.value=300;b.dispatchEvent(new Event('input'));});
 ok(/۲ از ۵/.test(await count()),'slider range 100–300 → 2 records');
 await pg.evaluate(()=>{const [a,b]=document.querySelectorAll('.flt-prev .flt-slider input[type=range]');a.value=350;a.focus();a.dispatchEvent(new Event('input'));});
 ok(await pg.evaluate(()=>{const [a,b]=document.querySelectorAll('.flt-prev .flt-slider input[type=range]');return Number(a.value)<=Number(b.value);}),'handles cannot cross');
 // عنوان نمایشی و ذخیره
 await pg.locator('.flt-item').nth(0).locator('.flt-row input[type=text]:not(.flt-qp)').fill('بازهٔ مبلغ (ریال)');
 if(SH)await pg.screenshot({path:SH+'/filters-edit.png',fullPage:true});
 await pg.click('text=ذخیرهٔ فیلتر');await pg.waitForSelector('.flt-card');
 const saved=await pg.evaluate(()=>{const f=DB.get('filters',[])[0];return {n:f.name,src:f.src,k:f.items.map(i=>i.key+':'+i.ctl).join(),lbl:f.items[0].label,sys:'sys' in f};});console.log(JSON.stringify(saved));
 ok(saved.n==='فیلتر خرید'&&saved.src.type==='form'&&saved.src.id==='fP'&&saved.k==='amt:slider,cat:multi,urg:bool,dt:daterange,ttl:text'&&saved.lbl==='بازهٔ مبلغ (ریال)','filter saved with source, fields, methods and display label');
 ok(await pg.evaluate(()=>/فیلتر خرید/.test(document.querySelector('.flt-card').textContent)&&/فرم «درخواست خرید»/.test(document.querySelector('.flt-card').textContent)),'list shows the saved filter');
 // فیلتر روی گزارش
 await pg.click('text=فیلتر تازه');await pg.waitForSelector('.flt-edit');await pg.fill('.flt-cfg input[type=text]','فیلتر گزارش');
 await sels().nth(0).selectOption('report');await sels().nth(1).selectOption('rp1');
 const ro=await pg.evaluate(()=>[...[...document.querySelectorAll('.flt-cfg select')].pop().options].map(o=>o.value));ok(ro.includes('t0.amt')&&ro.includes('t0.cat'),'report source lists its source fields (t0.*)');
 await add('t0.cat');await pg.locator('.flt-item').nth(0).locator('.flt-row select').selectOption('chips');await pg.waitForTimeout(80);
 await pg.locator('.flt-prev .flt-chip:has-text("اداری")').click();ok(/۲ از ۵/.test(await count()),'report filter with chips; preview counts base records');
 await pg.click('text=ذخیرهٔ فیلتر');await pg.waitForFunction(()=>document.querySelectorAll('.flt-card').length===2);
 // اعتبارسنجی نام تکراری
 await pg.click('text=فیلتر تازه');await pg.fill('.flt-cfg input[type=text]','فیلتر خرید');await sels().nth(1).selectOption('fP');await add('amt');await pg.click('text=ذخیرهٔ فیلتر');
 ok(await pg.evaluate(()=>/همین نام/.test(document.querySelector('.flt-cfg .err').textContent)),'duplicate name rejected');
 // وابستگی‌ها
 const dep=await pg.evaluate(()=>{const f=Store.forms[0];return fieldDeps(f,f.fields[0]).map(d=>d.t).join(' | ');});ok(/فیلتر اطلاعاتی «فیلتر خرید»/.test(dep)&&/فیلتر اطلاعاتی «فیلتر گزارش»/.test(dep)===false,'field delete analysis lists filters using the field');
 const pl=await pg.evaluate(()=>{const P=delPlan('forms',['fP'],true);return {n:P.n.flt,l:delLines(P).join(' | ')};});ok(pl.n===2&&/۲ فیلتر اطلاعاتی/.test(pl.l),'deleting the form lists its filters');
 ok(await pg.evaluate(()=>SB_COLLS.includes('filters')&&BACKUP_KEYS.includes('filters')&&TR_DB.includes('filters')),'filters are synced, backed up and restorable from trash');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
