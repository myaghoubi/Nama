// ثبت‌نام نقش‌محور در حالت سازمانی (پایگاه‌دادهٔ سازمان با درایور SQL) — شاخهٔ orgSignupInsert/fb_signup و ورود خودکار (1.70.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof DB!=='undefined'&&typeof signupDialog!=='undefined'&&typeof rmSet!=='undefined');
 // شبیه‌سازی حالت سازمانیِ SQL: درایور neon (نه orgrpc) + نقش‌های مجاز به ثبت‌نام؛ تابع سرور و ورود راه‌دور با stub
 await pg.evaluate(()=>{
   rmSet({id:'org1',desc:{k:'neon'},session:{uid:'a',exp:Date.now()+36e5},admin:true});
   DB.set('roles',[{id:'r_app',name:'متقاضی',signup:'active'},{id:'r_mem',name:'عضو',signup:'pending'},{id:'r_x',name:'بایگانی'}]);
   window.__ins=[];
   window.orgSignupInsert=async(rn,p)=>{window.__ins.push({rn,user:JSON.parse(JSON.stringify(p))});return {rows:[]};};
   window.rmLogin=async(un)=>({id:'srv_'+un,name:'کاربر سرور',username:un,roles:['متقاضی']});
 });
 ok(await pg.evaluate(()=>signupOrgOn()===true),'signupOrgOn(): true for a SQL org database (rmOn, driver ≠ orgrpc)');
 ok(await pg.evaluate(()=>{const s=signupRoles().map(r=>r.name).sort();return s.length===2&&s.includes('متقاضی')&&s.includes('عضو');}),'signupRoles(): allowed roles resolved from synced roles in org mode');

 // صفحهٔ ورود در حالت سازمانی هم باید دکمه‌های ثبت‌نام را نشان دهد
 await pg.evaluate(()=>{clearSession();viewLogin();});await pg.waitForTimeout(200);
 const btns=await pg.evaluate(()=>[...document.querySelectorAll('.login .card button')].map(b=>b.textContent.trim()));
 ok(btns.filter(t=>t==='ثبت‌نام').length===1,'org mode: login page shows a single «ثبت‌نام» button: '+JSON.stringify(btns.filter(t=>/ثبت‌نام/.test(t))));

 // ثبت‌نام نوع «فعال»: کاربر روی سرور ساخته می‌شود (orgSignupInsert) و ورود خودکار انجام می‌شود
 await pg.evaluate(()=>{window.__ins=[];window.__done=null;signupDialog(DB.get('roles',[]).find(r=>r.id==='r_app'),(u)=>{window.__done=u&&u.id;});});
 await pg.waitForSelector('dialog[open] .dlg-foot .btn.primary');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]'),ins=[...d.querySelectorAll('input')];ins[0].value='علی';ins[1].value='ali';ins[3].value='secret123';ins[4].value='secret123';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(250);
 const act=await pg.evaluate(()=>({n:window.__ins.length,rn:window.__ins[0]&&window.__ins[0].rn,un:window.__ins[0]&&window.__ins[0].user.username,hash:!!(window.__ins[0]&&window.__ins[0].user.hash),done:window.__done,localN:DB.get('users',[]).filter(u=>u.username==='ali').length}));
 ok(act.n===1&&act.rn==='متقاضی'&&act.un==='ali'&&act.hash,'active org signup calls fb_signup with role, username and password hash');
 ok(act.done==='srv_ali','active org signup auto-logs in via the server (rmLogin)');
 ok(act.localN===0,'active org signup does NOT create a local user row (server is the source of truth)');

 // ثبت‌نام نوع «غیرفعال»: ساخته می‌شود ولی ورود خودکار نمی‌شود
 await pg.evaluate(()=>{document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch{}});window.__ins=[];window.__done2='NO';signupDialog(DB.get('roles',[]).find(r=>r.id==='r_mem'),()=>{window.__done2='YES';});});
 await pg.waitForSelector('dialog[open] .dlg-foot .btn.primary');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]'),ins=[...d.querySelectorAll('input')];ins[0].value='رضا';ins[1].value='reza';ins[3].value='secret123';ins[4].value='secret123';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(250);
 const pend=await pg.evaluate(()=>({n:window.__ins.length,rn:window.__ins[0]&&window.__ins[0].rn,done:window.__done2}));
 ok(pend.n===1&&pend.rn==='عضو'&&pend.done==='NO','pending org signup creates the account server-side but does NOT auto-login');

 // خطای سرور (نام کاربری تکراری) پیام فارسی نشان دهد و دیالوگ باز بماند
 await pg.evaluate(()=>{document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch{}});window.orgSignupInsert=async()=>{throw new Error('username_taken');};signupDialog(DB.get('roles',[]).find(r=>r.id==='r_app'),()=>{});});
 await pg.waitForSelector('dialog[open] .dlg-foot .btn.primary');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]'),ins=[...d.querySelectorAll('input')];ins[0].value='x';ins[1].value='ali';ins[3].value='secret123';ins[4].value='secret123';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>{const d=document.querySelector('dialog[open]');return !!d&&/تکراری|قبلاً استفاده/.test((d.querySelector('.su-msg')||{}).textContent||'');}),'server duplicate error shows a Persian message and keeps the dialog open');
 await pg.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch{}}));

 // (1.71.0) کارت به‌روزرسانی پایگاه سازمان با SQLِ fb_signup برای اعمال درون‌برنامه‌ای
 ok(await pg.evaluate(()=>ORG_FN_SQL.join(' ').includes('create or replace function public.fb_signup')),'ORG_FN_SQL holds the fb_signup definition for in-app org-DB update');
 ok(await pg.evaluate(()=>{const c=orgUpgradeCard();return !!c&&/fb_signup/.test(c.textContent||'')&&/به‌روزرسانی پایگاه سازمان/.test(c.textContent||'');}),'org-DB upgrade card renders with the fb_signup SQL (SQL org mode)');
 // حتی وقتی دستگاه عملیاتی متصل نیست، کارت (با SQL برای اجرای دستی) باید رندر شود تا در صفحهٔ «پایگاه‌دادهٔ سازمان» دیده شود
 ok(await pg.evaluate(()=>{DB.set('remote',null);const c=orgUpgradeCard();return !!c&&/fb_signup/.test(c.textContent||'');}),'upgrade card still renders (SQL-only) when the device is not operationally connected');

 // (1.74.0) صفحهٔ ثبت‌نام چندنقشی در حالت سازمانی: orgSignupInsertMulti با آرایهٔ نقش‌ها صدا زده می‌شود و ورود خودکار برای فعال
 await pg.evaluate(()=>{rmSet({id:'org1',desc:{k:'neon'},session:{uid:'a',exp:Date.now()+36e5},admin:true}); // بازگردانی حالت سازمانی (مرحلهٔ پیشین remote را خالی کرد)
   window.__m=[];window.orgSignupInsertMulti=async(rns,p)=>{window.__m.push({rns,user:JSON.parse(JSON.stringify(p))});return {rows:[]};};
   window.rmLogin=async(un)=>({id:'srvm_'+un,name:'x',username:un,roles:['متقاضی']});window.__mdone=null;location.hash='#/signup';route();});
 await pg.waitForSelector('.su-roles .btn.tgl');
 await pg.evaluate(()=>{[...document.querySelectorAll('.su-roles .btn.tgl')].find(b=>/متقاضی/.test(b.textContent)).click();
   const ins=[...document.querySelectorAll('.card .field input')];ins[0].value='نوید';ins[1].value='navid';ins[3].value='secret123';ins[4].value='secret123';
   [...document.querySelectorAll('.card .btn.primary')].find(b=>b.textContent.trim()==='ثبت‌نام').click();});
 await pg.waitForTimeout(350);
 const om=await pg.evaluate(()=>({n:window.__m.length,rns:window.__m[0]&&window.__m[0].rns,un:window.__m[0]&&window.__m[0].user.username,hash:!!(window.__m[0]&&window.__m[0].user.hash)}));
 ok(om.n===1&&Array.isArray(om.rns)&&om.rns.join(',')==='متقاضی'&&om.un==='navid'&&om.hash,'org signup screen calls fb_signup_multi with a role array, username and hash');

 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})();
