// ثبت‌نام نقش‌محور پیش از ورود + نشانهٔ کاربران تازه + درون‌ریزی CSV کاربران (1.68.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof DB!=='undefined'&&typeof signupDialog!=='undefined');
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof DB!=='undefined'&&typeof signupDialog!=='undefined');await pg.waitForTimeout(200);
 // نقش‌ها: یکی «مجاز و فعال» با فرم پروفایل، یکی «مجاز و غیرفعال»، یکی غیرمجاز؛ و یک مدیر برای ورود
 await pg.evaluate(async()=>{
   Store.forms=[...Store.forms,{id:'pf_ap',title:'پروفایل متقاضی',fields:[{id:'nat',label:'کد ملی',type:'text'}],hidden:true,profileOf:'r_app'}];
   DB.set('roles',[{id:'r_adm',name:'مدیر کل',perms:['users','settings','forms','records','reports','process']},
     {id:'r_app',name:'متقاضی',perms:['records'],signup:'active',profile:'pf_ap'},
     {id:'r_mem',name:'عضو',perms:['records'],signup:'pending'},
     {id:'r_x',name:'بایگانی',perms:['records']}]);
   const c=await makeCred('adminpass1');
   DB.set('users',[{id:'ua',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,...c}]);
   DB.set('auth',{on:true});setSession('ua');});

 // ۱) signupRoles: فقط دو نقش مجاز
 ok(await pg.evaluate(()=>{const s=signupRoles().map(r=>r.name).sort();return s.length===2&&s.includes('متقاضی')&&s.includes('عضو');}),'signupRoles(): only the two allowed roles (active + pending)');

 // ۲) دیالوگ ثبت‌نام «مجاز و فعال»: کاربر فعال + selfReg + نقش + رکورد پروفایل
 await pg.evaluate(()=>{window.__done=null;const r=DB.get('roles',[]).find(x=>x.id==='r_app');signupDialog(r,(u,isNew)=>{window.__done={id:u.id,isNew};});});
 await pg.waitForSelector('dialog[open]');await pg.waitForTimeout(100);
 ok(await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .prof-form input')].length===1),'active-role signup form includes the role profile field (کد ملی)');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]'),ins=[...d.querySelectorAll('input')];
   ins[0].value='سارا متقاضی';ins[1].value='sara';ins[2].value='09120000000';ins[3].value='secret123';ins[4].value='secret123';
   const pf=d.querySelector('.prof-form input');if(pf)pf.value='0012345678';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(300);
 const act=await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.username==='sara');const rec=u&&recordsOf('pf_ap').find(x=>x.uid===u.id);
   return {ok:!!u,active:u&&u.active,self:u&&u.selfReg,role:u&&(u.roles||[]).join(','),hash:!!(u&&u.hash),rec:rec&&rec.data&&rec.data.nat,done:window.__done&&window.__done.isNew};});
 ok(act.ok&&act.active===true&&act.self===true&&act.role==='متقاضی'&&act.hash,'active signup creates an active local user in the role, flagged selfReg');
 ok(act.rec==='0012345678','role profile answers are saved as the user profile record');
 ok(act.done===true,'active signup calls onDone for auto-login');

 // ۳) دیالوگ ثبت‌نام «مجاز و غیرفعال»: کاربر غیرفعال + pending (نیازمند تأیید)
 await pg.evaluate(()=>{window.__done2='NOTCALLED';const r=DB.get('roles',[]).find(x=>x.id==='r_mem');signupDialog(r,()=>{window.__done2='CALLED';});});
 await pg.waitForSelector('dialog[open]');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]'),ins=[...d.querySelectorAll('input')];
   ins[0].value='رضا عضو';ins[1].value='reza';ins[2].value='';ins[3].value='secret123';ins[4].value='secret123';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(250);
 const pend=await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.username==='reza');return {ok:!!u,active:u&&u.active,pending:u&&u.pending,done:window.__done2};});
 ok(pend.ok&&pend.active===false&&pend.pending===true,'pending signup creates an inactive user needing admin activation');
 ok(pend.done==='NOTCALLED','pending signup does NOT auto-login');

 // ۴) رد نام کاربری تکراری
 await pg.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch{}}));
 await pg.evaluate(()=>{const r=DB.get('roles',[]).find(x=>x.id==='r_app');signupDialog(r,()=>{});});
 await pg.waitForSelector('dialog[open] .dlg-foot .btn.primary');
 await pg.evaluate(()=>{const d=document.querySelector('dialog[open]'),ins=[...d.querySelectorAll('input')];
   ins[0].value='x';ins[1].value='sara';ins[3].value='secret123';ins[4].value='secret123';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(250);
 const dup=await pg.evaluate(()=>{const d=document.querySelector('dialog[open]');return {msg:d?(d.querySelector('.su-msg')||{}).textContent:'',n:DB.get('users',[]).filter(u=>u.username==='sara').length};});
 ok(/تکراری|قبلاً استفاده/.test(dup.msg)&&dup.n===1,'duplicate username is rejected (no second user created)');
 await pg.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch{}}));

 // ۵) صفحهٔ ورود: دکمهٔ ثبت‌نام برای هر نقش مجاز
 await pg.evaluate(()=>{clearSession();viewLogin();});await pg.waitForTimeout(200);
 const btns=await pg.evaluate(()=>[...document.querySelectorAll('.login .card button')].map(b=>b.textContent.trim()));
 ok(btns.filter(t=>t==='ثبت‌نام').length===1&&btns.filter(t=>/ثبت‌نام در نقش/.test(t)).length===0,'login page shows a single «ثبت‌نام» button when a role allows signup: '+JSON.stringify(btns.filter(t=>/ثبت‌نام/.test(t))));

 // ۶) صفحهٔ کاربران: نشانهٔ «ثبت‌نام جدید» و «در انتظار تأیید»
 await pg.evaluate(()=>{setSession('ua');location.hash='#/users';});await pg.waitForTimeout(500);
 const marks=await pg.evaluate(()=>{const t=document.querySelector('#app').innerText;return {newReg:/ثبت‌نام جدید/.test(t),pending:/در انتظار تأیید/.test(t)};});
 ok(marks.newReg&&marks.pending,'users page marks newly self-registered (active) and pending users');

 // ۷) درون‌ریزی CSV کاربران — دکمهٔ «درون‌ریزی CSV» روی نوار پایین (کنار «کاربر جدید»)
 await pg.evaluate(()=>{const btn=[...document.querySelectorAll('.fbar button,button')].find(b=>/درون‌ریزی CSV/.test(b.textContent));if(btn)btn.click();});
 await pg.waitForSelector('dialog[open]');
 await pg.evaluate(()=>{document.querySelector('dialog[open] textarea').value=
   'username,password,name,phone,roles,active\nn1,pass12345,کاربر یک,0911,متقاضی|عضو,بله\nn2,,کاربر دو,,بایگانی,خیر\nsara,x,تکراری,,,بله';});
 await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(400);
 const imp=await pg.evaluate(()=>{const U=DB.get('users',[]);const n1=U.find(u=>u.username==='n1'),n2=U.find(u=>u.username==='n2');
   return {n1:!!n1,n1roles:n1&&(n1.roles||[]).join(','),n1hash:!!(n1&&n1.hash),n1active:n1&&n1.active,n2:!!n2,n2active:n2&&n2.active,n2hash:!!(n2&&n2.hash),dupCount:U.filter(u=>u.username==='sara').length};});
 ok(imp.n1&&imp.n1roles==='متقاضی,عضو'&&imp.n1hash&&imp.n1active===true,'CSV import: n1 created with roles, password hash and active=true');
 ok(imp.n2&&imp.n2active===false&&!imp.n2hash,'CSV import: n2 inactive and without a password hash (empty password)');
 ok(imp.dupCount===1,'CSV import: duplicate username «sara» is skipped');

 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await pg.screenshot({path:path.join(SHOTS,'signup.png')}).catch(()=>{});
 await b.close();app.close();
})();
