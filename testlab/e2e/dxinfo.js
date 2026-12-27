// 1.91.0: نوار «سیستم اطلاعاتی» در کارتابل/پرونده‌ها و طراحی فیلتر (فیلتر منبع‌ها)، فیلتر جمع‌شده با خلاصه در صفحهٔ رکوردها
// (تعریف/ویرایش با پشتهٔ فعالیت‌ها)، فرم اطلاعات تکمیلی مقادیر دامنه و دریافت مقدار فیلد (مثلاً نقشه) از آن هنگام انتخاب مقدار.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(600);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{
   const A={id:'fa',title:'درخواست خرید',sys:'edu',fields:[{id:'st',label:'وضعیت',type:'select',options:['باز','بسته']},{id:'am',label:'مبلغ',type:'number'}]};
   const B={id:'fb',title:'ثبت پژوهش',sys:'res',fields:[{id:'t',label:'عنوان',type:'text'}]};
   DB.set('forms',[...DB.get('forms',[]),A,B]);const R=Store.records;R.fa=[['باز',10],['باز',60],['بسته',30],['بسته',90]].map(([s,a],i)=>({id:'r'+i,createdAt:Date.now()-i*1000,data:{st:s,am:a}}));Store.records=R;
   setSysFilter('');});
 // ۱) کارتابل و پرونده‌ها: نوار سیستم اطلاعاتی بالای صفحه
 await go('#/cases');
 const copts=await pg.locator('.cases-sysbar .sysf select option').allTextContents();
 ok(copts.includes('همهٔ سیستم‌ها')&&copts.some(t=>/آموزشی/.test(t))&&copts.some(t=>/پژوهشی/.test(t)),'cases page: info-system select at the top ('+copts.length+' options)');
 await pg.selectOption('.cases-sysbar .sysf select','edu');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>sysFilter==='edu')&&await pg.locator('.cases-sysbar .sysf select').inputValue()==='edu','cases page: choosing a system sets the global system filter and re-renders');
 // ۲) طراحی فیلتر: نوار سیستم بالای فرم و فیلتر فرم‌های منبع
 await go('#/filters/new');
 const tgt=()=>pg.locator('.flt-cfg .flt-row label:has-text("منبع داده") select').first();
 ok(await pg.locator('.flt-sysbar .sysf select').count()===1&&await pg.evaluate(()=>{const s=document.querySelector('.flt-sysbar'),c=document.querySelector('.flt-edit');return !!(s.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING);}),'filter designer: info-system select above the design form');
 let o=await tgt().locator('option').allTextContents();ok(o.includes('درخواست خرید')&&!o.includes('ثبت پژوهش'),'system «edu» ⇒ only its forms as source ('+o.join(' | ')+')');
 await pg.selectOption('.flt-sysbar .sysf select','res');await pg.waitForTimeout(300);
 o=await tgt().locator('option').allTextContents();ok(o.includes('ثبت پژوهش')&&!o.includes('درخواست خرید'),'switching to «res» refilters the sources without leaving the page');
 await pg.selectOption('.flt-sysbar .sysf select','');await pg.waitForTimeout(300);
 o=await tgt().locator('option').allTextContents();ok(o.includes('ثبت پژوهش')&&o.includes('درخواست خرید'),'«all systems» ⇒ all forms');
 // ۳) صفحهٔ رکوردها: تعریف فیلتر با پشتهٔ فعالیت‌ها، نوار جمع‌شده با خلاصه
 await go('#/records/fa');
 ok(await pg.locator('.rec-fltrow .rec-flt-new').count()===1,'records page: «define a filter for records» when the form has none');
 await pg.click('.rec-fltrow .rec-flt-new');await pg.waitForFunction(()=>location.hash==='#/filters/new');await pg.waitForTimeout(500);
 ok(await tgt().inputValue()==='fa','new filter opens with this form preset as its source');
 await pg.fill('.flt-cfg input >> nth=0','فیلتر خرید');
 const add=async k=>{await pg.selectOption('.flt-cfg .card:has-text("فیلدهای فیلتر") > select',k);await pg.waitForTimeout(200);};
 await add('st');await add('am');
 await pg.click('.flt-cfg button:has-text("ذخیره و استفاده")');await pg.waitForFunction(()=>location.hash==='#/records/fa');await pg.waitForTimeout(600);
 const bar=pg.locator('.rec-fltrow .flt-bar');
 ok(await pg.locator('.rec-fltsel select').inputValue()!==''&&await bar.count()===1&&await pg.locator('.rec-fltrow .flt-bar-panel').isHidden()&&/بدون فیلتر/.test(await bar.textContent()),'back on records: filter selected and shown collapsed («بدون فیلتر»)');
 ok(await pg.locator('#app details.rec').count()===4,'unfiltered ⇒ 4 records');
 await pg.click('.rec-fltrow .flt-bar-btn');await pg.waitForTimeout(200);
 await pg.locator('.rec-fltrow .flt-panel .flt-pill:has-text("بسته"), .rec-fltrow .flt-panel label:has-text("بسته")').first().click();
 await pg.locator('.rec-fltrow .flt-panel .flt-mm input').nth(0).fill('50');
 await pg.click('.rec-fltrow .flt-bar-apply');await pg.waitForTimeout(500);
 const sm=await pg.locator('.rec-fltrow .flt-bar-sum').textContent();
 ok(await pg.locator('#app details.rec').count()===1&&/وضعیت: بسته/.test(sm)&&/مبلغ: از ۵۰/.test(sm)&&await pg.locator('.rec-fltrow .flt-bar-panel').isHidden(),'apply ⇒ 1 record; collapsed bar summarizes «'+sm+'»');
 ok(/۱ از ۴ رکورد/.test(await pg.textContent('.rec-fltrow')),'count «۱ از ۴»');
 await pg.click('.rec-fltrow .flt-bar-btn');await pg.waitForTimeout(200);
 ok(await pg.locator('.rec-fltrow .flt-panel .flt-mm input').nth(0).inputValue()==='50','reopening shows the current values for changing');
 await pg.click('.rec-fltrow .flt-bar-clear');await pg.waitForTimeout(500);
 ok(await pg.locator('#app details.rec').count()===4&&/بدون فیلتر/.test(await bar.textContent()),'clear ⇒ all records again');
 await pg.click('.rec-flt-edit');await pg.waitForTimeout(600);
 ok(/^#\/filters\/.+/.test(await pg.evaluate(()=>location.hash))&&/در حال ویرایش/.test(await pg.textContent('.act-bar')),'«edit filter» opens it in the activity stack');
 await pg.evaluate(()=>actCancel(false));await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>location.hash)==='#/records/fa','cancel returns to the records page');
 // ۴) دامنه با فرم اطلاعات تکمیلی
 await pg.evaluate(()=>{DB.set('domains',[...DB.get('domains',[]),{id:'dc',name:'شهرها',sys:'',parent:'',items:[{key:'1',value:'تبریز',parents:[]},{key:'2',value:'شیراز',parents:[]}]}]);setSysFilter('');});
 await go('#/domains/dc');
 ok(await pg.locator('.dx-card .dx-new').count()===1,'domain page: «create extra-info form»');
 await pg.click('.dx-card .dx-new');await pg.waitForTimeout(500);
 ok(/^#\/builder\/.+/.test(await pg.evaluate(()=>location.hash))&&/در حال ویرایش/.test(await pg.textContent('.act-bar')),'the ready-made form opens in the builder on the activity stack');
 await pg.click('#app .btn.primary:has-text("ذخیره و استفاده")');await pg.waitForTimeout(600);
 const xf=await pg.evaluate(()=>{const d=domById('dc'),f=domXForm(d);return f&&{id:f.id,key:domXKey(f,d).id,geo:f.fields.find(x=>x.type==='geo').id,desc:f.fields.find(x=>x.type==='textarea').id,keyDom:domXKey(f,d).domainId};});
 ok(xf&&xf.keyDom==='dc','extra-info form created: key field bound to the domain + map + description');
 ok(await pg.locator('.dx-btn').count()===2&&await pg.locator('.tabulator-col:has-text("اطلاعات تکمیلی")').count()===1,'each value row gets an extra-info button');
 await pg.locator('.tabulator-row:has-text("تبریز") .dx-btn').click();await pg.waitForTimeout(600);
 ok(await pg.evaluate(id=>location.hash==='#/fill/'+id,xf.id)&&/تبریز/.test(await pg.textContent('.fill-ctx'))&&await pg.evaluate(k=>{const s=[...document.querySelectorAll('#app select')].find(x=>[...x.options].some(o=>o.value==='تبریز'));return s&&s.value;},xf.key)==='تبریز','fill opens prefilled with the value (and a context note)');
 await pg.fill('#app textarea','پایتخت آذربایجان شرقی');
 await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(600);
 ok(await pg.evaluate(()=>location.hash)==='#/domains/dc'&&await pg.locator('.tabulator-row:has-text("تبریز") .dx-btn.dx-has').count()===1,'save returns to the domain; the value is marked as having info');
 // موقعیت دو شهر (به‌جای کلیک روی نقشه) و فرم دارای «شهر» + نقشه + توضیح متصل
 await pg.evaluate(x=>{const R=Store.records,L=R[x.id]||[];L.forEach(r=>{if(r.data[x.key]==='تبریز')r.data[x.geo]={k:'point',c:[38.08,46.29]};});
   L.push({id:'sh',createdAt:Date.now(),data:{[x.key]:'شیراز',[x.geo]:{k:'point',c:[29.61,52.53]},[x.desc]:'شهر راز'}});R[x.id]=L;Store.records=R;
   DB.set('forms',[...DB.get('forms',[]),{id:'fv',title:'بازدید',fields:[{id:'ct',label:'شهر',type:'select',domainId:'dc',options:['تبریز','شیراز']},
     {id:'mp',label:'محل',type:'geo',dxf:{src:'ct',col:x.geo}},{id:'nt',label:'یادداشت',type:'text',dxf:{src:'ct',col:x.desc}}]}]);},xf);
 // ویرایشگر فیلد: بخش «دریافت مقدار از اطلاعات تکمیلی دامنه»
 await go('#/builder/fv');
 const ed=await pg.evaluate(()=>{const d=JSON.parse(JSON.stringify(getForm('fv')));openFieldEditor(d,d.fields[1],()=>{});const dl=document.querySelector('dialog[open]');
   const s=dl.querySelector('.dxf-src'),c=dl.querySelector('.dxf-col');return {src:s&&s.value,srcOpts:s?[...s.options].map(o=>o.textContent):[],col:c&&c.value,colOpts:c?[...c.options].map(o=>o.textContent):[]};});
 ok(ed.src==='d:ct'&&ed.srcOpts.some(t=>/شهر/.test(t)&&/شهرها/.test(t))&&ed.colOpts.some(t=>/موقعیت روی نقشه/.test(t))&&!ed.colOpts.some(t=>/توضیحات/.test(t)),'field editor: source = city field; only same-type (map) columns offered');
 await pg.evaluate(()=>document.querySelector('dialog[open]').close());
 // پر کردن: انتخاب شهر ⇒ نقشه و یادداشت از اطلاعات تکمیلی
 await go('#/fill/fv');
 const city=pg.locator('#app select').first();
 const geoV=()=>pg.locator('#app input[placeholder="انتخاب روی نقشه…"]').inputValue();
 await city.selectOption('شیراز');await pg.waitForTimeout(400);
 let t=await geoV();
 ok(/29\.61000, 52\.53000/.test(t)&&await pg.locator('#app input[type=text]').last().inputValue()==='شهر راز'&&await pg.locator('#app .dxf-got').count()===2,'choosing «شیراز» ⇒ map field gets its location and the note its description');
 await city.selectOption('تبریز');await pg.waitForTimeout(400);t=await geoV();
 ok(/38\.08000, 46\.29000/.test(t)&&await pg.locator('#app input[type=text]').last().inputValue()==='پایتخت آذربایجان شرقی','changing to «تبریز» ⇒ map moves to Tabriz and the note follows (entered earlier from the domain page)');
 await pg.locator('#app input[type=text]').last().fill('دستی');await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(500);
 const saved=await pg.evaluate(()=>{const r=recordsOf('fv').slice(-1)[0];return r&&r.data;});
 ok(saved&&saved.ct==='تبریز'&&saved.mp&&saved.mp.c[0]===38.08&&saved.nt==='دستی','saved record keeps the received map value and the user\'s own edit');
 // ویرایش رکورد موجود: بدون تغییر شهر، مقدار ذخیره‌شده دست نمی‌خورد
 const rid=await pg.evaluate(()=>recordsOf('fv').slice(-1)[0].id);await go('#/fill/fv/'+rid);
 ok(await pg.locator('#app input[type=text]').last().inputValue()==='دستی','editing an existing record does not overwrite it until the city changes');
 await pg.screenshot({path:SHOTS+'/dxinfo.png'});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
