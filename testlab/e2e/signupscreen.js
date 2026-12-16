// صفحهٔ ثبت‌نام نقش‌محور (1.74.0): یک دکمهٔ ثبت‌نام + شمارهٔ نسخه در ورود؛ انتخاب چندنقشی و فرم پروفایل؛ ورود/در انتظار تأیید
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof DB!=='undefined'&&typeof viewSignup!=='undefined');
 await pg.evaluate(async()=>{
   Store.forms=[...Store.forms,{id:'pf_ap',title:'پروفایل متقاضی',fields:[{id:'nat',label:'کد ملی',type:'text'}],hidden:true,profileOf:'r_app'}];
   DB.set('roles',[{id:'r_adm',name:'مدیر کل',perms:['users','settings','forms','records','reports','process']},
     {id:'r_app',name:'متقاضی',perms:['records'],signup:'active',profile:'pf_ap'},
     {id:'r_mem',name:'عضو',perms:['records'],signup:'pending'},
     {id:'r_x',name:'بایگانی',perms:['records']}]);
   const c=await makeCred('adminpass1');DB.set('users',[{id:'ua',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,...c}]);
   DB.set('auth',{on:true});clearSession();location.hash='#/';route();});
 await pg.waitForTimeout(300);

 // ۱) صفحهٔ ورود: فقط یک دکمهٔ «ثبت‌نام» (نه به ازای هر نقش) + شمارهٔ نسخه به‌جای دکمهٔ بروزرسانی
 const lg=await pg.evaluate(()=>{const btns=[...document.querySelectorAll('.login .card button')].map(b=>b.textContent.trim());
   const sg=btns.filter(t=>t==='ثبت‌نام');const perRole=btns.filter(t=>/ثبت‌نام در نقش/.test(t));
   const vlink=document.querySelector('.login a[href="#/update"]');
   return {sg:sg.length,perRole:perRole.length,ver:vlink?vlink.textContent:'',noUpdBtn:!/بروزرسانی برنامه/.test(document.querySelector('.login').innerText)};});
 ok(lg.sg===1&&lg.perRole===0,'login page shows exactly one «ثبت‌نام» button (no per-role buttons)');
 ok(/نسخهٔ/.test(lg.ver)&&lg.noUpdBtn,'login footer shows the version number (links to #/update) instead of the update button');

 // ۲) باز شدن صفحهٔ ثبت‌نام با دکمه‌های دوحالتهٔ نقش
 await pg.evaluate(()=>{[...document.querySelectorAll('.login .card button')].find(b=>b.textContent.trim()==='ثبت‌نام').click();});
 await pg.waitForTimeout(300);
 const sc=await pg.evaluate(()=>({tgl:document.querySelectorAll('.su-roles .btn.tgl').length,hasFields:!!document.querySelector('.card .field input'),route:location.hash}));
 ok(sc.route==='#/signup'&&sc.tgl===2&&sc.hasFields,'signup screen opens with a toggle button per allowed role (2) and the user fields');

 // ۳) انتخاب نقشِ «فعال» با فرم پروفایل ← ورود مستقیم پس از ثبت‌نام + ذخیرهٔ پروفایل
 await pg.evaluate(()=>{[...document.querySelectorAll('.su-roles .btn.tgl')].find(b=>/متقاضی/.test(b.textContent)).click();});
 await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>document.querySelectorAll('.su-prof input').length===1),'selecting a role with a profile form reveals its profile field');
 await pg.evaluate(()=>{const ins=[...document.querySelectorAll('.card .field input')];ins[0].value='سارا';ins[1].value='sara';ins[2].value='0912';ins[3].value='secret123';ins[4].value='secret123';const pf=document.querySelector('.su-prof input');if(pf)pf.value='0012345678';});
 await pg.evaluate(()=>{[...document.querySelectorAll('.card .btn.primary')].find(b=>b.textContent.trim()==='ثبت‌نام').click();});
 await pg.waitForTimeout(500);
 const a3=await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.username==='sara');const rec=u&&recordsOf('pf_ap').find(x=>x.uid===u.id);
   return {ok:!!u,active:u&&u.active,roles:u&&(u.roles||[]).join(','),self:u&&u.selfReg,loggedIn:!!(currentUser()&&currentUser().username==='sara'),rec:rec&&rec.data&&rec.data.nat};});
 ok(a3.ok&&a3.active===true&&a3.roles==='متقاضی'&&a3.self===true&&a3.loggedIn,'active-only signup creates the user and logs in directly');
 ok(a3.rec==='0012345678','profile answers saved for the registered user');

 // ۴) نقشِ «در انتظار تأیید» ← پیام انتظار، بدون ورود
 await pg.evaluate(()=>{clearSession();location.hash='#/signup';route();});await pg.waitForTimeout(300);
 await pg.evaluate(()=>{[...document.querySelectorAll('.su-roles .btn.tgl')].find(b=>/عضو/.test(b.textContent)).click();
   const ins=[...document.querySelectorAll('.card .field input')];ins[0].value='رضا';ins[1].value='reza';ins[3].value='secret123';ins[4].value='secret123';
   [...document.querySelectorAll('.card .btn.primary')].find(b=>b.textContent.trim()==='ثبت‌نام').click();});
 await pg.waitForTimeout(400);
 const a4=await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.username==='reza');return {active:u&&u.active,pending:u&&u.pending,wait:/در انتظار فعال‌سازی/.test(document.querySelector('#app').innerText),loggedIn:!!currentUser()};});
 ok(a4.active===false&&a4.pending===true&&a4.wait&&!a4.loggedIn,'pending-role signup shows the “awaiting admin activation” message and does not log in');

 // ۵) انتخاب چند نقش که یکی pending است ← کل حساب pending
 await pg.evaluate(()=>{clearSession();location.hash='#/signup';route();});await pg.waitForTimeout(300);
 await pg.evaluate(()=>{[...document.querySelectorAll('.su-roles .btn.tgl')].forEach(b=>{if(/متقاضی|عضو/.test(b.textContent))b.click();});
   const ins=[...document.querySelectorAll('.card .field input')];ins[0].value='علی';ins[1].value='ali';ins[3].value='secret123';ins[4].value='secret123';
   const pf=document.querySelector('.su-prof input');if(pf)pf.value='1';
   [...document.querySelectorAll('.card .btn.primary')].find(b=>b.textContent.trim()==='ثبت‌نام').click();});
 await pg.waitForTimeout(400);
 const a5=await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.username==='ali');return {roles:u&&(u.roles||[]).slice().sort().join(','),active:u&&u.active,pending:u&&u.pending};});
 ok(a5.active===false&&a5.pending===true&&/متقاضی/.test(a5.roles)&&/عضو/.test(a5.roles),'multi-role signup is pending if any chosen role is pending; user gets all chosen roles');

 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await pg.screenshot({path:path.join(SHOTS,'signupscreen.png')}).catch(()=>{});
 await b.close();app.close();
})();
