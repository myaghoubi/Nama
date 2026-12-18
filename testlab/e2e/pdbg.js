// 1.94.0: اجرای آزمایشی مرحله‌به‌مرحلهٔ مدل فرایند در طراح (الهام از n8n): جعبهٔ شنی، سه ستون (گذشته | کار جاری | مسیرها)،
// فرم و پنل ویژگی‌ها و پنجره‌ها درون کادر، کشیدن متغیر روی فیلد/ویژگی، ارزیابی زندهٔ شرط و انتخاب دستی مسیر، بازگشت به گام قبل.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});
 await pg.waitForSelector('.pdbg-open:not([disabled])',{timeout:15000});await pg.waitForTimeout(800);
 const real0=await pg.evaluate(()=>({cases:localStorage.getItem('fb.cases'),recs:JSON.stringify(['smp_f_req','smp_f_sup','smp_f_hr','smp_f_mgr','smp_f_fin'].map(f=>recordsOf(f).length)),pdata:localStorage.getItem('fb.pdata')}));
 await pg.click('.pdbg-open');await pg.waitForSelector('.pdbg .pdbg-work',{timeout:10000});await pg.waitForTimeout(600);
 // ۱) چیدمان سه‌ستونه: گذشته چپ، کار جاری وسط، مسیرها راست؛ نمودار بالا
 const lay=await pg.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {past:r('.pdbg-past'),cur:r('.pdbg-mid'),paths:r('.pdbg-paths'),diag:r('.pdbg-diag'),canvas:!!document.querySelector('.pdbg-diag .bpcanvas .djs-container')};});
 ok(lay.past.right<=lay.cur.left+1&&lay.cur.right<=lay.paths.left+1&&lay.diag.bottom<=lay.cur.top+1&&lay.canvas,'desktop: diagram on top, then past (left) | current (middle) | paths (right)');
 ok(/ثبت درخواست مرخصی/.test(await pg.textContent('.pdbg-work'))&&await pg.locator('.pdbg-work .pdbg-form .field').count()>=4,'first task «ثبت درخواست مرخصی» with its form in the middle');
 ok(await pg.locator('.pdbg-mid .bp-props').count()===1&&/فرم مرتبط/.test(await pg.textContent('.pdbg-mid .bp-props')),'the task properties panel is inside the middle column');
 ok(await pg.locator('[data-element-id="Task_Request"].pdbg-m-cur').count()===1,'diagram marks the current task');
 // ۲) فرم اول و ثبت (بدون اعتبارسنجی برای تاریخ)
 const fld=lbl=>pg.locator(`.pdbg-work .field:has(.lbl:text-is("${lbl}"))`);
 await fld('نام کارمند').locator('input').fill('مریم');await fld('نوع مرخصی').locator('select').selectOption('استحقاقی');await fld('تعداد روز').locator('input').fill('7');
 await pg.locator('.pdbg-work label.chk:has-text("بدون اعتبارسنجی") input').check();
 await pg.click('.pdbg-submit');await pg.waitForTimeout(600);
 ok(await pg.locator('.pdbg-items .pdbg-it').count()===2&&/بررسی سرپرست/.test(await pg.textContent('.pdbg-items'))&&/بررسی منابع انسانی/.test(await pg.textContent('.pdbg-items')),'AND split ⇒ two parallel tasks as tabs');
 ok(await pg.locator('.pdbg-steps .pdbg-step').count()===2&&/تعداد روز/.test(await pg.textContent('.pdbg-steps .pdbg-step.now'))&&/۷|7/.test(await pg.textContent('.pdbg-steps .pdbg-step.now')),'left: steps with the previous form data (تعداد روز ۷)');
 const vrow=pg.locator('.pdbg-vars[data-scope=case] .pdbg-var:has(.pdbg-vk:text-is("تعداد روز"))');
 ok(await vrow.count()===1&&/7/.test(await vrow.locator('.pdbg-vv').textContent()),'case variables list «تعداد روز = 7»');
 ok(await pg.locator('.pdbg-vars[data-scope=proc]').count()===1,'global (process) variables section present');
 ok(!/\bnull\b|undefined/.test(await pg.textContent('.pdbg')),'no «null»/«undefined» text in the debug panels');
 // ۳) کشیدن متغیر روی فیلد فرم (HR: «مانده مرخصی») و روی ویژگی‌ها (پیش‌شرط)
 await pg.click('.pdbg-it:has-text("بررسی منابع انسانی")');await pg.waitForTimeout(400);
 await vrow.dragTo(fld('مانده مرخصی').locator('input'));await pg.waitForTimeout(200);
 ok(await fld('مانده مرخصی').locator('input').inputValue()==='7','drag «تعداد روز» onto a form field ⇒ value 7');
 const pre=pg.locator('.pdbg-mid .bp-props input[placeholder^="مثلاً: شماره قرارداد"]');
 await vrow.dragTo(pre);await pg.waitForTimeout(200);
 ok(await pre.inputValue()==='تعداد روز','drag onto a property (pre-condition) ⇒ the variable name');
 await pre.fill('');await pre.dispatchEvent('change');
 // ۴) پنجره‌ها درون کادر
 // ویرایش ویژگی در اجرای آزمایشی واقعاً در مدل ثبت می‌شود
 await pre.fill('تعداد روز > 0');await pre.dispatchEvent('change');await pg.waitForTimeout(1300);
 ok(await pg.evaluate(()=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');const n=(p.draft||p).nodes.find(x=>x.id==='Task_HR');return n&&n.pre==='تعداد روز > 0';}),'editing a property during the test run is saved in the process model');
 await pre.fill('');await pre.dispatchEvent('change');
 // پنجره‌های پنل ویژگی‌ها درون کادر؛ پنجره‌های فیلدهای فرم شناور و عادی
 await pre.dispatchEvent('pointerdown');await pg.evaluate(()=>{window.__d=openDialog(h('p',{},'آزمون پنجره'),{title:'پنجرهٔ ویژگی'});});await pg.waitForTimeout(150);
 ok(await pg.locator('.pdbg-dlgs .dlg-inline:has-text("آزمون پنجره")').count()===1&&await pg.locator('dialog[open]').count()===0,'a dialog opened from the properties panel appears inline in the middle panel');
 await pg.evaluate(()=>window.__d.close());ok(await pg.locator('.pdbg-dlgs .dlg-inline').count()===0,'inline dialog closes');
 await fld('مانده مرخصی').locator('input').dispatchEvent('pointerdown');await pg.evaluate(()=>{window.__d=openDialog(h('p',{},'پنجرهٔ فیلد'),{title:'فیلد'});});await pg.waitForTimeout(150);
 ok(await pg.locator('dialog[open]:has-text("پنجرهٔ فیلد")').count()===1&&await pg.locator('.pdbg-dlgs .dlg-inline').count()===0,'a dialog opened from a form field stays a normal floating dialog');
 await pg.evaluate(()=>window.__d.close());
 await pg.click('.pdbg-submit');await pg.waitForTimeout(600);
 // ۵) مسیرها: ارزیابی زنده با مقدار فرم و انتخاب دستی
 ok(/بررسی سرپرست/.test(await pg.textContent('.pdbg-work'))&&/اتصال موازی/.test(await pg.textContent('.pdbg-paths')),'after HR: supervisor task; right panel walks through the AND join');
 const gwSup=pg.locator('.pdbg-paths .pdbg-gw[data-gw="Gw_Sup"]');
 ok(await gwSup.count()===1,'right panel shows the next XOR «نظر سرپرست؟» with its branches');
 await fld('نظر سرپرست').locator('select').selectOption('رد');await pg.waitForTimeout(500);
 const rej=gwSup.locator('.pdbg-br[data-edge="Flow_Rej1"]');
 ok(/✓ برقرار/.test(await rej.textContent())&&await rej.evaluate(e=>e.classList.contains('on')),'live evaluation from the form being filled: «نظر سرپرست = رد» ✓');
 await fld('نظر سرپرست').locator('select').selectOption('تأیید');await pg.waitForTimeout(500);
 ok(await gwSup.locator('.pdbg-br[data-edge="Flow_Ok"]').evaluate(e=>e.classList.contains('on')),'changing the form ⇒ default branch predicted');
 await pg.screenshot({path:SHOTS+'/pdbg-mid.png'});
 // انتخاب دستی مسیر کوتاه در «بیش از ۵ روز؟» (با ۷ روز باید مدیر می‌آمد)
 await pg.click('.pdbg-allgw summary');const gwDays=pg.locator('.pdbg-paths .pdbg-gw[data-gw="Gw_Days"]');
 if(!(await gwDays.evaluate(e=>e.open)))await gwDays.locator('summary').click();
 ok(await gwDays.locator('.pdbg-br[data-edge="Flow_Long"]').evaluate(e=>e.classList.contains('on')),'with 7 days the manager branch is predicted');
 await gwDays.locator('.pdbg-br[data-edge="Flow_Short"] input[type=radio]').check();await pg.waitForTimeout(300);
 ok(await gwDays.evaluate(e=>e.classList.contains('forced'))&&await pg.locator('[data-element-id="Flow_Short"].pdbg-m-force').count()>=1,'forced branch marked in panel and on the diagram');
 // ویژگی‌های یک مسیر منشعب در پنل ویژگی‌ها
 await gwSup.locator('.pdbg-br[data-edge="Flow_Rej1"] .pdbg-brp').click();await pg.waitForTimeout(300);
 ok(/شرط این مسیر|متن شرط/.test(await pg.textContent('.pdbg-mid .bp-props')),'branch «properties» shows the sequence-flow panel in the middle');
 await pg.click('.pdbg-it:has-text("بررسی سرپرست"), .pdbg-work');
 await pg.evaluate(()=>{PDBG.sel=null;pdbgRender(PDBG);});await pg.waitForTimeout(300);
 await fld('نظر سرپرست').locator('select').selectOption('تأیید');
 await pg.click('.pdbg-submit');await pg.waitForTimeout(700);
 ok(/ثبت نهایی مرخصی/.test(await pg.textContent('.pdbg-work'))&&await pg.locator('[data-element-id="Task_Final"].pdbg-m-cur').count()===1,'forced path ⇒ «ثبت نهایی مرخصی» (manager skipped)');
 ok(await pg.evaluate(()=>pdbgRead(PDBG,()=>pdbgMain(PDBG)).history.some(x=>/اجرای آزمایشی: مسیر/.test(x.text))),'case history notes the manual choice');
 // ۶) گام قبل و بازگشت به گام دلخواه
 await pg.click('.pdbg-back');await pg.waitForTimeout(500);
 ok(/بررسی سرپرست/.test(await pg.textContent('.pdbg-work'))&&await pg.locator('.pdbg-steps .pdbg-step').count()===3,'«گام قبل» ⇒ back to the supervisor task (3 steps)');
 await pg.locator('.pdbg-steps .pdbg-step').first().locator('summary').click();await pg.locator('.pdbg-steps .pdbg-step').first().locator('.pdbg-goto').click();await pg.waitForTimeout(500);
 ok(/ثبت درخواست مرخصی/.test(await pg.textContent('.pdbg-work'))&&await pg.locator('.pdbg-steps .pdbg-step').count()===1&&await pg.locator('.pdbg-vars[data-scope=case] .pdbg-var').count()===0,'go to step 1 ⇒ first task again, variables cleared');
 // ۷) ویرایش متغیر و پیش‌شرط با «سراسری»
 await pg.click('.pdbg-vars[data-scope=case] .pdbg-vadd');await pg.waitForTimeout(400);
 // prompt با dialog.accept() مقدار پیش‌فرض خالی می‌دهد ⇒ متغیری ساخته نمی‌شود
 await pg.evaluate(()=>pdbgSetVar(PDBG,'case','تعداد روز','3'));await pg.waitForTimeout(400);
 ok(/3/.test(await vrow.locator('.pdbg-vv').textContent())&&/تغییر دستی/.test(await pg.textContent('.pdbg-steps')),'manual variable edit is a step');
 await vrow.locator('.pdbg-vv').click();await pg.locator('.pdbg-vin').fill('2');await pg.locator('.pdbg-vin').press('Enter');await pg.waitForTimeout(400);
 ok(/2/.test(await vrow.locator('.pdbg-vv').textContent()),'inline edit of a value');
 // متغیر object: نمایش JSON سلسله‌مراتبی و جمع‌شونده
 await pg.evaluate(()=>pdbgSetVar(PDBG,'case','مشتری',{نام:'علی',نشانی:{شهر:'تبریز',کد:5,تأیید:true},اقلام:[{کد:1},{کد:2}]}));await pg.waitForTimeout(400);
 const ov=pg.locator('.pdbg-vars[data-scope=case] .pdbg-var:has(.pdbg-vk:text-is("مشتری"))');
 const tr1=await ov.evaluate(r=>{const t=r.querySelector('.pdbg-vtree>.pdbg-jt');const rows=[...t.querySelector('.pdbg-jb').children].map(x=>x.querySelector('.pdbg-jk').textContent);const nested=[...t.querySelector('.pdbg-jb').children].find(x=>x.querySelector('.pdbg-jk').textContent==='نشانی').querySelector('.pdbg-jt');
   return {open:t.open,rows,sum:r.querySelector('.pdbg-vv').textContent,nestedOpen:nested.open,nestedSum:nested.querySelector('summary').textContent,nestedBuilt:nested.querySelector('.pdbg-jb').children.length};});
 ok(tr1.open&&tr1.rows.join('|')==='نام|نشانی|اقلام'&&/۳ کلید/.test(tr1.sum)&&!tr1.nestedOpen&&/۳ کلید/.test(tr1.nestedSum)&&tr1.nestedBuilt===0,'object variable as a JSON tree: first level open, nested objects collapsed ('+tr1.sum+')');
 await ov.locator('.pdbg-jr:has(> .pdbg-jk:text-is("نشانی")) > .pdbg-jt > summary').click();await pg.waitForTimeout(150);
 const tr2=await ov.locator('.pdbg-jr:has(> .pdbg-jk:text-is("نشانی")) > .pdbg-jt').innerText();
 ok(/شهر/.test(tr2)&&/"تبریز"/.test(tr2)&&/5/.test(tr2)&&/true/.test(tr2),'expanding a nested object shows its content');
 await ov.locator('.pdbg-jr:has(> .pdbg-jk:text-is("اقلام")) > .pdbg-jt > summary').click();await pg.waitForTimeout(150);
 await ov.screenshot({path:SHOTS+'/pdbg-json.png'});
 ok(/\[۰\]/.test(await ov.locator('.pdbg-jr:has(> .pdbg-jk:text-is("اقلام"))').innerText())&&/۲ مورد/.test(await ov.locator('.pdbg-jr:has(> .pdbg-jk:text-is("اقلام")) summary').first().textContent()),'array of objects shows its items as nested nodes');
 await pg.evaluate(()=>pdbgSetVar(PDBG,'proc','سقف','10'));await pg.waitForTimeout(300);
 ok(/سقف/.test(await pg.textContent('.pdbg-vars[data-scope=proc]')),'global variable set in the sandbox');
 // ۸) تا پایان
 await pg.locator('.pdbg-work label.chk:has-text("بدون اعتبارسنجی") input').check();await pg.click('.pdbg-submit');await pg.waitForTimeout(500);
 for(const t of ['بررسی منابع انسانی','بررسی سرپرست']){await pg.evaluate(t=>{const it=pdbgRead(PDBG,()=>pdbgItems(PDBG)).find(x=>x.label===t);PDBG.sel=it.k;pdbgRender(PDBG);},t);await pg.waitForTimeout(300);
   if(t==='بررسی سرپرست')await fld('نظر سرپرست').locator('select').selectOption('تأیید');else await fld('مانده مرخصی').locator('input').fill('20');
   await pg.click('.pdbg-submit');await pg.waitForTimeout(500);}
 await fld('شمارهٔ ثبت').locator('input').fill('A-1');await pg.click('.pdbg-submit');await pg.waitForTimeout(600);
 ok(/پرونده به پایان رسید/.test(await pg.textContent('.pdbg-work'))&&/تمام‌شده/.test(await pg.textContent('.pdbg-bar')),'run to the end ⇒ completed');
 await pg.screenshot({path:SHOTS+'/pdbg.png'});
 // ۹) پایان آزمایش: چیزی در دادهٔ واقعی نیست؛ نمودار و پنل سر جایشان
 await pg.click('.pdbg-close');await pg.waitForTimeout(500);
 const real1=await pg.evaluate(()=>({cases:localStorage.getItem('fb.cases'),recs:JSON.stringify(['smp_f_req','smp_f_sup','smp_f_hr','smp_f_mgr','smp_f_fin'].map(f=>recordsOf(f).length)),pdata:localStorage.getItem('fb.pdata')}));
 ok(real1.cases===real0.cases&&real1.recs===real0.recs&&real1.pdata===real0.pdata,'sandbox: no case, record or process data written to the app ('+real1.recs+')');
 ok(await pg.locator('.pdbg').count()===0&&await pg.locator('.bp-work .bp-props').count()===1&&await pg.locator('.bp-work .bpcanvas').count()===1&&await pg.evaluate(()=>DLG_HOST===null),'closing restores the editor layout');
 ok(await pg.locator('.djs-element.pdbg-m-cur, .djs-element.pdbg-m-done').count()===0,'diagram markers removed');
 // ۱۰) موبایل: یک ستون با زبانه
 await pg.setViewportSize({width:420,height:860});await pg.waitForTimeout(300);await pg.click('.pdbg-open');await pg.waitForSelector('.pdbg .pdbg-work');await pg.waitForTimeout(400);
 const mob=await pg.evaluate(()=>({tabs:getComputedStyle(document.querySelector('.pdbg-tabs')).display,past:getComputedStyle(document.querySelector('.pdbg-past')).display,cur:getComputedStyle(document.querySelector('.pdbg-mid')).display}));
 ok(mob.tabs==='flex'&&mob.past==='none'&&mob.cur==='block','mobile: tabs, one column at a time');
 await pg.click('.pdbg-tab:has-text("مسیرها")');ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.pdbg-paths')).display)==='block','mobile: switch to «مسیرها»');
 await pg.screenshot({path:SHOTS+'/pdbg-m.png'});
 await pg.keyboard.press('Escape');await pg.waitForTimeout(200);ok(await pg.locator('.pdbg').count()===0,'Escape closes');
 // ۱۱) مدل فعال: اجرای آزمایشی پیش‌نویس نسخهٔ بعد می‌سازد و ویژگی‌ها ویرایش‌پذیر و ماندگارند
 await pg.setViewportSize({width:1500,height:1000});
 await pg.evaluate(()=>{const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='active';x.version=1;delete x.draft;DB.set('processes',all);location.hash='#/cases';});await pg.waitForTimeout(400);
 await pg.evaluate(()=>{location.hash='#/process/smp_leave';});await pg.waitForSelector('.pdbg-open:not([disabled])',{timeout:15000});await pg.waitForTimeout(600);
 await pg.click('.pdbg-open');await pg.waitForSelector('.pdbg .pdbg-work',{timeout:15000});await pg.waitForTimeout(800);
 const ti=pg.locator('.pdbg-mid .bp-props .field:has(.lbl:text-is("عنوان وظیفه")) input');
 ok(await pg.evaluate(()=>!!DB.get('processes',[]).find(x=>x.id==='smp_leave').draft)&&await ti.count()===1&&!(await ti.isDisabled())&&/پیش‌نویس نسخهٔ ۲/.test(await pg.textContent('.pdbg-bar')),'active model ⇒ draft of version 2; task properties editable in the test run');
 await ti.fill('ثبت درخواست (ویرایش‌شده)');await ti.dispatchEvent('change');await pg.waitForTimeout(1300);
 ok(await pg.evaluate(()=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return p.status==='active'&&p.draft.nodes.find(n=>n.id==='Task_Request').label==='ثبت درخواست (ویرایش‌شده)'&&p.nodes.find(n=>n.id==='Task_Request').label!=='ثبت درخواست (ویرایش‌شده)';}),'the change is saved in the draft; the active version is untouched');
 await pg.click('.pdbg-close');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
