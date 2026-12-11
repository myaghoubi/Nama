// نوار پایین صفحه: دکمه‌های ایجاد (از نوار بالا و دکمه‌های شناور)، رونوشت دکمه‌های انتهای محتوا وقتی دیده نمی‌شوند، صفحه‌های پردکمه، پنهان بودن بدون دکمه
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const SH=process.env.SHOTS;
 const pg=await (await b.newContext({viewport:{width:420,height:760}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   Store.forms=[{id:'fE',title:'کارکنان',fields:Array.from({length:14},(_,i)=>({id:'f'+i,label:'فیلد '+(i+1),type:'text'}))}];
   const R=Store.records;R.fE=Array.from({length:12},(_,i)=>({id:'e'+i,createdAt:Date.now()-i*1e6,data:{f0:'نفر '+i}}));Store.records=R;});
 const go=async hs=>{await pg.evaluate(x=>{location.hash=x;},hs);await pg.waitForTimeout(350);};
 const bar=()=>pg.evaluate(()=>{const f=document.querySelector('#app>.fbar');return !f||f.hidden?null:{fix:[...f.querySelectorAll('.fbar-fix .btn')].map(b=>b.textContent.trim()),px:[...f.querySelectorAll('.fbar-px:not([hidden]) .btn')].map(b=>b.textContent.trim())};});
 await go('#/filters');let B=await bar();
 ok(B&&B.fix.some(t=>/فیلتر تازه/.test(t))&&!(await pg.evaluate(()=>/فیلتر تازه/.test(document.querySelector('.bar').textContent))),'«فیلتر تازه» moved from the top bar to the bottom bar');
 await go('#/forms');B=await bar();ok(B&&B.fix.some(t=>/فرم جدید/.test(t))&&!(await pg.evaluate(()=>document.querySelector('.fab'))),'floating «فرم جدید» button sits on the bottom bar');
 ok(B&&B.fix.some(t=>/حذف جمعی/.test(t))&&!(await pg.evaluate(()=>[...document.querySelectorAll('main .btn.danger')].some(b=>/حذف جمعی/.test(b.textContent)))),'forms: bulk-delete button moved to the bottom bar (not inline in the page)');
 // (1.69.0) حذف جمعی به انتهای نوار: چپ در راست‌به‌چپ (left < create)
 const posB=await pg.evaluate(()=>{const f=document.querySelector('#app>.fbar');const del=[...f.querySelectorAll('.btn')].find(b=>/حذف جمعی/.test(b.textContent)),cr=[...f.querySelectorAll('.btn')].find(b=>/فرم جدید/.test(b.textContent));return del&&cr?{del:del.getBoundingClientRect().left,cr:cr.getBoundingClientRect().left,dir:getComputedStyle(document.documentElement).direction}:null;});
 ok(posB&&posB.dir==='rtl'&&posB.del<posB.cr,'RTL: bulk-delete sits at the far (left) end of the bar, past the create button');
 await go('#/records/fE');B=await bar();ok(B&&B.fix.some(t=>/رکورد جدید/.test(t))&&B.fix.some(t=>/حذف جمعی/.test(t))&&!B.px.length,'records: new record and bulk delete on the bar; per-record buttons are not mirrored');
 // فرم بلند: دکمه‌های ثبت روی نوار
 await go('#/fill/fE');B=await bar();
 ok(B&&B.px.some(t=>/ذخیره/.test(t)),'long form: end buttons (save) mirrored on the bar → '+(B&&B.px.join('،')));
 if(SH)await pg.screenshot({path:SH+'/fbar-fill.png'});
 await pg.fill('.form-fields input >> nth=0','تازه');const n0=await pg.evaluate(()=>Store.records.fE.length);
 await pg.click('.fbar-px .btn:has-text("ذخیره") >> nth=0');await pg.waitForTimeout(300);
 ok(await pg.evaluate(n=>Store.records.fE.length===n+1,n0),'clicking the mirrored save button saves the record');
 await go('#/fill/fE');await pg.evaluate(()=>document.body.scrollTo(0,1e5));await pg.waitForTimeout(300);B=await bar();
 ok(!B||!B.px.length,'mirrored buttons disappear when the real buttons are visible');
 // وضعیت غیرفعال از دکمهٔ اصلی خوانده می‌شود
 await pg.evaluate(()=>document.body.scrollTo(0,0));await pg.waitForTimeout(200);
 await pg.evaluate(()=>{const r=[...document.querySelectorAll('main .btn-row')].pop();r.querySelector('.btn.primary').disabled=true;});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>{const x=document.querySelector('.fbar-px .btn.primary');return !!x&&x.disabled;}),'disabled state is mirrored');
 // بدون دکمه ⇒ نوار پنهان
 await go('#/nothing-here');ok(!(await bar()),'no buttons → no bottom bar');
 // صفحهٔ پردکمه (همگام‌سازی): دکمه‌های کارتِ وسط صفحه فقط وقتی ردیف خودش دیده نشود
 await go('#/sync');B=await bar();ok(!B||!B.px.some(t=>/پاک کردن/.test(t)),'many-button page: buttons of the last card are not pinned');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
