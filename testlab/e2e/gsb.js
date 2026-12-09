// ورود با Google از طریق Supabase Auth: دکمه، رفتن به authorize، برگشت با توکن در hash، ثبت‌نام با نقش پیش‌فرض، تأیید مدیر، نقش از app_metadata
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',SHOTS=process.env.SHOTS||require('os').tmpdir();
let ME={email:'new@uni.ac.ir',app_metadata:{provider:'google'},user_metadata:{full_name:'کاربر گوگل'}},auth=[];
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/auth/v1/user'){auth.push(q.headers.authorization);r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(ME));}
  if(u.pathname==='/auth/v1/authorize'){auth.push('AUTHZ '+u.search);r.writeHead(200,{'content-type':'text/html'});return r.end('<p>google</p>');}
  if(u.pathname.startsWith('/rest/v1/')){r.writeHead(200,{'content-type':'application/json'});return r.end(q.method==='GET'?'[]':'');}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1100,height:900}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);
 await pg.evaluate(([u,l])=>{localStorage.setItem('fb.sample','1');localStorage.setItem('fbx.lang',l);DB.set('roles',[{id:'r1',name:'مدیر کل',perms:PERMS.map(p=>p[0])},{id:'r2',name:'کارشناس',perms:['records']}]);
   DB.set('users',[{id:'adm',name:'مدیر',username:'adm',roles:['مدیر کل'],active:true,hash:'h',salt:'s'}]);DB.set('auth',{on:true});
   sbSet({url:u,anon:'anon',on:false});DB.set('gauth',{via:'supabase',signup:true,approve:false,roles:['کارشناس'],domains:'uni.ac.ir'});clearSession();},[base,LANG]);
 await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(600);
 ok(await pg.locator('.g-sb').count()===1,'Supabase Google button on login page');await pg.screenshot({path:SHOTS+`/gsb_login_${LANG}.png`});
 await pg.click('.g-sb');await pg.waitForTimeout(700);
 const az=auth.find(x=>x.startsWith('AUTHZ'));console.log(az);ok(az&&/provider=google/.test(az)&&/redirect_to=http/.test(az),'redirects to Supabase authorize with provider=google');
 const back=async()=>{await pg.goto('about:blank');await pg.goto(base+'/#access_token=AT1&refresh_token=RT1&expires_in=3600&token_type=bearer');await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(900);
   return pg.evaluate(()=>({h:location.hash,u:currentUser()&&{name:currentUser().name,roles:currentUser().roles,g:currentUser().google,sb:currentUser().supabase},s:!!sbCfg().session,on:sbCfg().on}));};
 // ۱) ثبت‌نام باز ⇒ کاربر تازه با نقش پیش‌فرض
 let st=await back();console.log(JSON.stringify(st));
 ok(st.h==='#/'&&st.u&&st.u.name==='کاربر گوگل'&&st.u.roles.join()==='کارشناس'&&st.u.g&&st.u.sb&&st.s&&st.on,'OAuth return: signed in, new user with default role, session stored, sync on');
 ok(auth.includes('Bearer AT1'),'token verified via /auth/v1/user');
 // ۲) دامنهٔ نامجاز
 await pg.evaluate(()=>clearSession());ME={...ME,email:'x@gmail.com'};st=await back();ok(!st.u,'domain restriction applies');
 // ۳) تأیید مدیر
 await pg.evaluate(()=>{DB.set('gauth',{...DB.get('gauth',{}),approve:true,domains:''});clearSession();});ME={...ME,email:'p@x.com'};st=await back();
 const pend=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.username==='p@x.com'));console.log(JSON.stringify(st),JSON.stringify(pend));ok(!st.u&&pend&&pend.gPending&&pend.active===false,'with approval: pending user, not signed in');
 // ۴) نقش از app_metadata (مدیر)
 await pg.evaluate(()=>clearSession());ME={email:'boss@x.com',app_metadata:{fb_role:'admin'},user_metadata:{}};st=await back();ok(st.u&&st.u.roles.includes('مدیر کل'),'roles from app_metadata (fb_role admin)');
 // ۵) خطای OAuth
 await pg.evaluate(()=>clearSession());await pg.goto('about:blank');await pg.goto(base+'/#error=access_denied&error_description=denied');await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>location.hash==='#/'&&!currentUser()),'OAuth error handled');
 // ۶) تنظیمات: انتخاب روش
 await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.id==='adm');setSession(u.id,false);location.hash='#/users/login';});await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(800);
 ok(await pg.locator('text='+(LANG==='fa'?'روشن است':'On')).count()>=1,'settings card shows enabled');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
