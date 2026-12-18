// فیلتر پارامترهای گزارش (1.43.0؛ جایگزین فرم پارامتر 1.42.0): ساخت از کادر فیلترها به‌صورت فیلتر اطلاعاتی، فیلتر از پارامتر، پنل بالای عنوان گزارش
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{const F={id:'sl',title:'فروش آزمون',fields:[{id:'rg',label:'منطقه',type:'select',options:['شمال','جنوب']},{id:'am',label:'مبلغ',type:'number'}]};
   DB.set('forms',[...DB.get('forms',[]),F]);const recs=Store.records;recs.sl=[['شمال',10],['شمال',50],['جنوب',20],['جنوب',70],['جنوب',90]].map(([a,b],i)=>({id:'s'+i,createdAt:Date.now()-i*1000,data:{rg:a,am:b}}));Store.records=recs;});
 // گزارش تازه (هنوز ذخیره نشده) و ساخت فیلتر پارامترها از کادر فیلترها
 await pg.evaluate(()=>{location.hash='#/report/new';});await pg.waitForTimeout(800);
 await pg.selectOption('.rb-cfg label.row:has-text("فرم پایه") select','sl');await pg.waitForTimeout(300);
 await pg.click('.rb-cfg .rb-charts label:has-text("عدد شاخص") input, .rb-cfg input[name=rbch] >> nth=0').catch(()=>{});
 await pg.evaluate(()=>{const i=[...document.querySelectorAll('.rb-cfg input[name=rbch]')].find(x=>/شاخص/.test(x.parentElement.textContent));if(i)i.click();});
 await pg.fill('.rb-cfg label.row:has-text("عنوان") input','فروش منطقه').catch(()=>{});
 ok(await pg.locator('.rb-pform button:has-text("ایجاد فیلتر پارامترها")').count()===1&&!(await pg.locator('text=ایجاد فرم پارامتر').count()),'filters box has «create parameter filter» (no parameter form)');
 const rid=await pg.evaluate(()=>{return null;});
 await pg.click('.rb-pform button:has-text("ایجاد فیلتر پارامترها")');await pg.waitForFunction(()=>location.hash==='#/filters/new');await pg.waitForTimeout(500);
 ok(await pg.locator('.flt-cfg select').nth(0).isDisabled()&&await pg.locator('.flt-cfg select').nth(1).isDisabled()&&/پارامترهای «/.test(await pg.inputValue('.flt-cfg input >> nth=0')),'info-filter editor opens with this (unsaved) report as fixed source');
 const add=async k=>{await pg.selectOption('.flt-cfg .card:has-text("فیلدهای فیلتر") > select',k);await pg.waitForTimeout(200);};
 await add('t0.rg');await add('t0.am');
 await pg.click('.flt-cfg button:has-text("ذخیره و استفاده")');await pg.waitForFunction(()=>location.hash==='#/report/new');await pg.waitForTimeout(700);
 const flt=await pg.evaluate(()=>{const f=DB.get('filters',[]).find(x=>x.src&&x.src.type==='report');return f&&{id:f.id,rid:f.src.id,items:f.items.map(i=>i.key+':'+i.ctl)};});
 console.log(JSON.stringify(flt));
 ok(flt&&flt.items.join()==='t0.rg:multi,t0.am:minmax'&&/فیلتر پارامترها/.test(await pg.textContent('.rb-pform')),'back in the report; the info filter is attached as its parameters');
 // فیلتر گزارش از پارامتر «مبلغ — کمترین»
 await pg.click('.rb-cfg button:text-is("فیلتر")');await pg.waitForTimeout(200);
 const ln=()=>pg.locator('.rb-line:has(.rb-psrc)').last();
 await ln().locator('select').nth(0).selectOption('t0.am');await pg.waitForTimeout(200);await ln().locator('select').nth(1).selectOption('>=');await pg.waitForTimeout(150);
 const popts=await ln().locator('.rb-psrc option').allTextContents();console.log(popts.join(' | '));
 ok(popts.includes('مقدار ثابت')&&popts.some(t=>/مبلغ.*کمترین/.test(t))&&popts.some(t=>/منطقه/.test(t)),'filter value can come from a parameter (range parts too)');
 await ln().locator('.rb-psrc').selectOption('t0.am|min');await pg.waitForTimeout(300);
 ok(!(await ln().locator('input[type=text]').count()),'no constant value input when a parameter is used');
 ok(await pg.locator('.rb-prev .rb-params').count()===1&&await pg.evaluate(()=>{const p=document.querySelector('.rb-prev .rb-params'),t=document.querySelector('.rb-prev h3');return !!(p.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING);}),'preview: parameter panel above the title');
 await pg.click('main button:has-text("ذخیرهٔ گزارش")');await pg.waitForTimeout(600);
 const rep=await pg.evaluate(id=>{const r=DB.get('reports',[]).find(x=>x.pfilter===id);return r&&{id:r.id,title:r.title,par:(r.filters||[]).map(f=>f.par||'')};},flt.id);
 ok(rep&&rep.id===flt.rid&&rep.par.join()==='t0.am|min','report saved with its parameter filter and parameter-based filter');
 // در «فیلترهای اطلاعاتی»
 await pg.evaluate(()=>{location.hash='#/filters';});await pg.waitForTimeout(600);
 ok(/فیلتر پارامترهای گزارش/.test(await pg.textContent('#app'))&&/گزارش «/.test(await pg.textContent('#app')),'the parameter filter is listed in information filters');
 await pg.evaluate(id=>{location.hash='#/filters/'+id;},flt.id);await pg.waitForTimeout(600);
 ok(await pg.locator('.flt-cfg select').nth(1).isDisabled()&&await pg.locator('.flt-item').count()===2,'and editable there (source locked)');
 // نمایش و اثر پارامترها
 await pg.evaluate(()=>{location.hash='#/reports';});await pg.waitForTimeout(900);
 const card=pg.locator(`.card[data-rid="${rep.id}"]`);
 const kpi=async()=>(await card.locator('.viz-kpi b').first().textContent()).trim();
 ok(await card.locator('.rb-params .flt-bar-btn').count()===1&&await card.locator('.rb-params .flt-bar-panel').isHidden()&&/بدون فیلتر/.test(await card.locator('.rb-params .flt-bar-btn').textContent()),'report card: parameters collapsed by default («بدون فیلتر»)');
 await card.locator('.rb-params .flt-bar-btn').click();await pg.waitForTimeout(200);
 ok(await card.locator('.rb-params .flt-panel').count()===1&&await card.evaluate(c=>{const p=c.querySelector('.rb-params'),t=c.querySelector('.card-top h2');return !!(p.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING);}),'report card: parameter panel above the title');
 ok(await kpi()==='۵','empty parameters ⇒ 5 rows');
 await card.locator('.rb-params .flt-multi label:has-text("جنوب")').click();await pg.waitForTimeout(600);ok(await kpi()==='۳','region parameter (applied directly to its column) ⇒ 3 rows');
 await card.locator('.rb-params .flt-mm input').nth(0).fill('80');await pg.waitForTimeout(600);ok(await kpi()==='۱','amount-min parameter used by the report filter ⇒ 1 row');
 {const sm=await card.locator('.rb-params .flt-bar-sum').textContent();ok(/منطقه: جنوب/.test(sm)&&/مبلغ: از ۸۰/.test(sm)&&(await card.locator('.rb-params .flt-bar-n').textContent())==='۲','collapsed bar shows a minimal summary of the set parameters ('+sm+')');}
 await pg.screenshot({path:SHOTS+'/reportparams.png'});
 await pg.evaluate(id=>{location.hash='#/rview/'+id;},rep.id);await pg.waitForTimeout(700);
 ok(await pg.locator('#app .rb-params').count()===1&&(await pg.locator('#app .viz-kpi b').first().textContent()).trim()==='۱'&&/جنوب/.test(await pg.textContent('#app .rb-params .flt-bar-sum')),'report view keeps the parameter values (shown in the collapsed summary)');
 await pg.click('#app .rb-params .flt-bar-btn');await pg.waitForTimeout(200);
 await pg.click('#app .rb-params button:has-text("پاک کردن پارامترها")');await pg.waitForTimeout(700);
 ok((await pg.locator('#app .viz-kpi b').first().textContent()).trim()==='۵','«clear parameters» resets the report');
 // ویرایش از گزارش
 await pg.evaluate(id=>{location.hash='#/report/'+id;},rep.id);await pg.waitForTimeout(700);
 await pg.click('.rb-pform button:has-text("ویرایش فیلتر پارامترها")');await pg.waitForTimeout(500);
 ok(await pg.evaluate(id=>location.hash==='#/filters/'+id,flt.id),'«edit parameter filter» opens it in the filter editor');
 await pg.evaluate(()=>actCancel(false));await pg.waitForTimeout(600);
 // حذف گزارش ⇒ فیلتر پارامترهایش هم
 await pg.evaluate(()=>{location.hash='#/reports';});await pg.waitForTimeout(700);
 await pg.click(`.card[data-rid="${rep.id}"] .rb-del`);await pg.waitForSelector('dialog[open]');await pg.click('dialog[open] .dlg-foot .btn.danger, dialog[open] button:has-text("حذف")');await pg.waitForTimeout(600);
 ok(await pg.evaluate(([r,f])=>!DB.get('reports',[]).some(x=>x.id===r)&&!DB.get('filters',[]).some(x=>x.id===f),[rep.id,flt.id]),'deleting the report also deletes its parameter filter');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
