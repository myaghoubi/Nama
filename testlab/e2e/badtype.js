// 1.102.1: فرم واردشده با فیلدهای بی‌نوع (type:null) یا نوع ناشناخته — فرم‌ساز (هر دو حالت) و پر کردن فرم نباید خطا دهند؛ نوع «متن کوتاه» در نظر گرفته می‌شود
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(700);};
 const appText=()=>pg.evaluate(()=>document.querySelector('#app').innerText);
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 const mk=()=>pg.evaluate(()=>{DB.set('forms',[...DB.get('forms',[]).filter(f=>f.id!=='bt'),{id:'bt',title:'مهمان',fields:[{id:'n',label:'نام',type:'text'},{id:'d',label:'رژیم غذایی',type:null,required:true},{id:'w',label:'کد عجیب',type:'barcode'},{id:'z',label:'بی‌نوع'}]}]);});
 for(const mode of ['0','1']){
   await mk();await pg.evaluate(m=>localStorage.setItem('fbx.fdmode',m),mode);
   await go('#/builder/bt');const t=await appText();
   ok(!/خطایی رخ داد/.test(t)&&/رژیم غذایی/.test(t),`form builder (${mode==='1'?'advanced':'classic'} mode) opens a form with untyped fields`);
   ok(/نوع ۳ فیلد/.test(await pg.evaluate(()=>(document.querySelector('#toast')||{}).textContent||'')),`${mode==='1'?'advanced':'classic'}: a toast explains the fix`);
 }
 await go('#/builder/new');ok(!/خطایی رخ داد/.test(await appText())&&await pg.locator('.fd-pi[data-k="money"]').count()===1,'new form opens; toolbox intact');
 // ذخیره در فرم‌ساز ⇒ نوع ماندگار
 await mk();await pg.evaluate(()=>localStorage.setItem('fbx.fdmode','0'));await go('#/builder/bt');
 await pg.click(`button[aria-label="ذخیره"]`);await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>getForm('bt').fields.every(f=>f.type==='text')),'saving the form stores «text» for the untyped fields');
 // پر کردن فرم بدون ذخیره در فرم‌ساز
 await mk();await go('#/fill/bt');const t2=await appText();
 ok(!/خطایی رخ داد/.test(t2)&&await pg.locator('#app .field:has-text("رژیم غذایی") input[type=text]').count()===1,'filling a form with untyped fields shows text boxes');
 await pg.fill('#app .field:has-text("نام") input','علی');await pg.fill('#app .field:has-text("رژیم غذایی") input','گیاهی');
 await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>{const r=recordsOf('bt').slice(-1)[0];return r&&r.data.d==='گیاهی';}),'record saves the value of an untyped field');
 ok(await pg.evaluate(()=>{const fs=[{type:null},{type:'x'},{type:'money'},{}];return fieldsFixTypes(fs)===3&&fs.map(f=>f.type).join()==='text,text,money,text';}),'fieldsFixTypes (used when installing a system package)');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
