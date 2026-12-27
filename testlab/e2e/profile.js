// پروفایل نقش، پروفایل کاربر، صفحهٔ اطلاعات پروفایل کاربر، تصویر پروفایل و تغییر گذرواژه (1.51.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(async()=>{
   DB.set('roles',[...DB.get('roles',[]),{id:'rk',name:'کارشناس آزمون',perms:['records']},{id:'rb',name:'بیمه آزمون',perms:['records']}]);
   const c=await makeCred('oldpass1');
   DB.set('users',[...DB.get('users',[]),{id:'ua',name:'مدیر سامانه',username:'admin2',roles:['مدیر کل'],active:true,hash:'h'},{id:'uk',name:'کیانا کارشناس',username:'kiana',roles:['کارشناس آزمون','بیمه آزمون'],active:true,...c}]);
   DB.set('auth',{on:true});setSession('ua');});
 await pg.evaluate(()=>{location.hash='#/users/rprof';});await pg.waitForTimeout(700);
 const tabs=await pg.$$eval('.us-tabs .fl-tab',a=>a.map(x=>x.textContent.replace(/\s*\(.*\)$/,'')));console.log(tabs.join(' | '));
 ok(tabs[2]==='پروفایل نقش'&&tabs[1]==='نقش‌ها'&&tabs[4]==='پروفایل کاربر'&&tabs[3]==='نقش کاربر در جایگاه سازمانی','tabs: «role profile» after «roles», «user profile» after «user positions»');
 await pg.fill('.rp-q','کارشناس آزمون');await pg.waitForTimeout(150);
 ok(await pg.locator('.ua-items .ua-item').count()===1,'role search filters the list');
 await pg.click('.ua-items .ua-item');await pg.waitForTimeout(150);
 ok(await pg.locator('.rp-new').count()===1,'role without a profile form shows «create profile form»');
 await pg.click('.rp-new');await pg.waitForTimeout(700);
 const F=await pg.evaluate(()=>{const r=DB.get('roles',[]).find(x=>x.id==='rk'),f=getForm(r.profile);return {h:location.hash,f,inList:Store.forms.filter(x=>!x.hidden).some(x=>x.id===r.profile),title:document.querySelector('.bar h1, h1')?.textContent||''};});
 ok(F.f&&F.f.hidden&&F.f.profileOf==='rk'&&F.h==='#/builder/'+F.f.id&&!F.inList,'form created, linked to the role (hidden from the forms list) and opened in the form builder');
 ok(/فرم پروفایل نقش/.test(F.title)&&!(await pg.locator('text=فرم پارامتر گزارش').count()),'builder opens the profile form for editing '+F.title);
 // فیلدها (به‌جای کشیدن در فرم‌ساز) و نقش دوم
 await pg.evaluate(()=>{const r=DB.get('roles',[]).find(x=>x.id==='rk');Store.forms=Store.forms.map(f=>f.id===r.profile?{...f,fields:[{id:'a',label:'کد پرسنلی',type:'text'},{id:'b',label:'تخصص',type:'text'}]}:f);
   const fid='pfb';Store.forms=[...Store.forms,{id:fid,title:'پروفایل بیمه',fields:[{id:'c',label:'شماره بیمه',type:'text'}],hidden:true,profileOf:'rb'}];DB.set('roles',DB.get('roles',[]).map(x=>x.id==='rb'?{...x,profile:fid}:x));});
 await pg.evaluate(()=>{location.hash='#/users/rprof';});await pg.waitForTimeout(600);
 ok(await pg.locator('.rp-edit').count()===1&&await pg.locator('.rp-prev input').count()===2,'role with a form: preview and «edit form» button');
 // تنظیم ثبت‌نام نقش (1.68.0): کارت «ثبت‌نام این نقش» و ذخیره در role.signup
 ok(await pg.locator('.rp-r .card select').count()>=1,'role profile pane shows the signup setting');
 await pg.evaluate(()=>roleSignupSet('rk','active'));
 ok(await pg.evaluate(()=>signupRoles().some(r=>r.id==='rk')),'setting a role to «مجاز» lists it in signupRoles()');
 // پروفایل کاربر (مدیر)
 await pg.evaluate(()=>{location.hash='#/users/uprof';});await pg.waitForTimeout(600);
 await pg.fill('.up-q','kiana');await pg.waitForTimeout(150);await pg.click('.up-item');await pg.waitForTimeout(300);
 const seps=await pg.$$eval('.up-r .prof-sep',a=>a.map(x=>x.textContent));
 ok(seps.length===2&&seps.includes('کارشناس آزمون')&&seps.includes('بیمه آزمون'),'user profile: one section per role, separated by a line with the role name');
 ok(await pg.locator('.prof-bar .up-save').count()===1,'save button in the bottom bar');
 await pg.locator('.up-r .field:has-text("کد پرسنلی") input').fill('۱۲۳');await pg.click('.up-save');await pg.waitForTimeout(300);
 let R=await pg.evaluate(()=>{const f=getForm(DB.get('roles',[]).find(x=>x.id==='rk').profile);return profRec(f.id,'uk');});
 ok(R&&R.data.a==='۱۲۳'&&JSON.stringify(R.adm)==='["a"]','admin value saved and marked as set by the admin');
 // کاربر
 await pg.evaluate(()=>{setSession('uk');buildDrawer();});await pg.evaluate(()=>{location.hash='#/forms';});await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>{const a=document.querySelector('.dr-foot a.dr-me');return !!a&&a.getAttribute('href')==='#/profile'&&/کیانا/.test(a.textContent);}),'user name at the bottom of the main menu links to the profile page');
 ok(await pg.evaluate(()=>{const b=document.querySelector('.dr-foot .dr-out');return !!b&&!b.textContent.trim()&&b.getAttribute('aria-label')==='خروج'&&!!b.querySelector('svg,i,[data-lucide]');}),'logout button is icon-only (label kept for screen readers)');
 await pg.evaluate(()=>document.querySelector('.dr-foot a.dr-me').click());await pg.waitForTimeout(600);
 let P=await pg.evaluate(()=>({h:location.hash,tabs:[...document.querySelectorAll('.pf-tabs .fl-tab')].map(x=>x.textContent),txt:document.querySelector('.pf-info-tab')?.textContent||'',logins:document.querySelectorAll('.pf-logins tr').length}));
 ok(P.h==='#/profile'&&P.tabs.length===3&&P.tabs[0]==='اطلاعات کاربری','profile page with a user-info tab and one tab per profile form');
 ok(/کیانا کارشناس/.test(P.txt)&&/kiana/.test(P.txt)&&/کارشناس آزمون/.test(P.txt)&&/بیمه آزمون/.test(P.txt)&&P.logins>=2,'user info, roles and login history');
 await pg.click('.pf-tabs .fl-tab[data-tab="rk"]');await pg.waitForTimeout(300);
 ok(await pg.locator('.ro-field:has-text("کد پرسنلی")').count()===1&&/۱۲۳/.test(await pg.locator('.ro-field:has-text("کد پرسنلی")').textContent()),'value set by the admin is read-only for the user');
 await pg.locator('.field:has-text("تخصص") input').fill('شبکه');await pg.click('.pf-save');await pg.waitForTimeout(300);
 R=await pg.evaluate(()=>{const f=getForm(DB.get('roles',[]).find(x=>x.id==='rk').profile);return profRec(f.id,'uk');});
 ok(R.data.a==='۱۲۳'&&R.data.b==='شبکه'&&JSON.stringify(R.adm)==='["a"]','user completes the empty field; admin value untouched');
 // تصویر پروفایل
 await pg.click('.pf-tabs .fl-tab[data-tab="info"]');await pg.waitForTimeout(300);
 const b64=await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=1600;c.height=900;const g=c.getContext('2d');for(let i=0;i<60;i++){g.fillStyle=`hsl(${i*6} 70% 50%)`;g.fillRect(Math.random()*1600,Math.random()*900,300,200);}return c.toDataURL('image/png').split(',')[1];});
 await pg.setInputFiles('.pf-file',{name:'me.png',mimeType:'image/png',buffer:Buffer.from(b64,'base64')});await pg.waitForTimeout(900);
 const ph=await pg.evaluate(async()=>{const p=userPhoto('uk');if(!p)return null;const i=new Image();await new Promise(r=>{i.onload=r;i.src=p;});return {len:p.length,w:i.width,h:i.height,jpg:p.startsWith('data:image/jpeg'),rec:!!uselfRec('uk'),drawer:!!document.querySelector('.dr-foot img.avatar'),page:!!document.querySelector('.pf-photo img.avatar')};});
 console.log(JSON.stringify(ph),'source PNG bytes',Buffer.from(b64,'base64').length);
 ok(ph&&ph.jpg&&ph.w===128&&ph.h===128&&ph.len<16000,'large photo stored as a small 128×128 JPEG');
 ok(ph&&ph.drawer&&ph.page,'photo shown as a circle at the bottom of the main menu and on the profile page');
 ok(await pg.evaluate(()=>{const k=sbLocal();return [...k.keys()].includes('records/__uself/uk');}),'photo is part of the synced data (records/__uself/<user>)');
 ok(await pg.evaluate(()=>{const tr=starterTr({startedBy:{id:'uk',name:'کیانا کارشناس'}});return !!tr[0].querySelector('img.avatar');}),'photo also appears next to the starter in case information');
 await pg.screenshot({path:SHOTS+'/profile.png'});
 // گذرواژه
 await pg.fill('.pf-pw0','wrongpass');await pg.fill('.pf-pw1','newpass22');await pg.fill('.pf-pw2','newpass22');await pg.click('.pf-pwbtn');await pg.waitForTimeout(800);
 ok(await pg.evaluate(async()=>{const u=userById('uk');return (await deriveHash('oldpass1',u.salt,u.kdf))===u.hash;}),'wrong current password ⇒ unchanged');
 await pg.fill('.pf-pw0','oldpass1');await pg.click('.pf-pwbtn');await pg.waitForTimeout(1200);
 ok(await pg.evaluate(async()=>{const u=userById('uk');return (await deriveHash('newpass22',u.salt,u.kdf))===u.hash;}),'correct current password ⇒ password changed');
 await pg.click('.pf-rm');await pg.waitForTimeout(300);ok(await pg.evaluate(()=>!userPhoto('uk')&&!!document.querySelector('.dr-foot .avatar-i')),'photo can be removed (initial shown instead)');
 // حذف فرم پروفایل نقش
 await pg.evaluate(()=>setSession('ua'));await pg.evaluate(()=>{location.hash='#/users/rprof';});await pg.waitForTimeout(500);
 await pg.fill('.rp-q','بیمه');await pg.waitForTimeout(100);await pg.click('.ua-items .ua-item');await pg.waitForTimeout(200);
 await pg.click('.rp-r button.danger');await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>!getForm('pfb')&&!DB.get('roles',[]).find(x=>x.id==='rb').profile),'«delete profile form» removes the form and the link');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
