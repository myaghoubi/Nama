// اطلاعات شروع‌کنندهٔ پرونده در «اطلاعات پرونده» و زبانهٔ «اطلاعات پرونده» در دسترسی نقش‌ها و کاربران (1.50.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='mlx');await installSystem(sy);
   const R=DB.get('roles',[]);const emp=R.find(r=>/کارمند/.test(r.name)&&/آزمایشی/.test(r.name)),mgr=R.find(r=>/مدیر واحد/.test(r.name));window.__R={emp:emp.name,mgr:mgr.name,empId:emp.id};
   DB.set('users',[...DB.get('users',[]),{id:'ue',name:'نسرین کارمندی',username:'nasrin.k',roles:[emp.name],active:true,hash:'h'},{id:'um',name:'مدیر آزمون',username:'boss',roles:[mgr.name],active:true,hash:'h'},{id:'ua',name:'مدیر سامانه',username:'admin2',roles:['مدیر کل'],active:true,hash:'h'}]);
   DB.set('auth',{on:true});setSession('ue');
   const p=DB.get('processes',[]).find(x=>x.id==='mlx_leave');const c=startCase(p,userById('ue'));window.__cid=c.id;});
 const R=await pg.evaluate(()=>__R);
 const taskInfo=async()=>{await pg.evaluate(()=>{location.hash='#/forms';});await pg.waitForTimeout(150);
   await pg.evaluate(()=>{const c=casesAll().find(x=>x.id===__cid),t=c.tasks.find(x=>x.status==='open');location.hash=`#/task/${c.id}/${t.id}`;});await pg.waitForTimeout(500);
   return pg.evaluate(()=>[...document.querySelectorAll('.cs-info tr')].map(r=>r.textContent));};
 let T=await taskInfo();console.log(JSON.stringify(T));
 ok(T.some(x=>/نام و نام خانوادگی/.test(x)&&/نسرین کارمندی/.test(x))&&T.some(x=>/نام کاربری/.test(x)&&/nasrin\.k/.test(x)),'task page: case info shows the starter name and username (allowed by default)');
 const caseInfo=()=>pg.evaluate(()=>{location.hash='#/case/'+__cid;return new Promise(r=>setTimeout(()=>{const cs=[...document.querySelectorAll('.card')].find(c=>/اطلاعات پرونده/.test((c.querySelector('h3')||{}).textContent||''));r({rows:cs?[...cs.querySelectorAll('tr.cs-starter')].map(x=>x.textContent):[],head:document.querySelector('#app main .card p.muted')?.textContent||''});},600));});
 let C=await caseInfo();ok(C.rows.length===2&&/نسرین/.test(C.head),'case page: «case information» card lists the starter; header names the starter');
 // نقش: غیرمجاز
 await pg.evaluate(n=>{DB.set('roles',DB.get('roles',[]).map(r=>r.name===n?{...r,cinfo:{starter:false}}:r));},R.emp);
 T=await taskInfo();ok(!T.some(x=>/نسرین|nasrin/.test(x)),'role denied ⇒ starter info hidden on the task page '+JSON.stringify(T));
 C=await caseInfo();ok(!C.rows.length&&!/نسرین/.test(C.head),'role denied ⇒ hidden on the case page too');
 ok(await pg.evaluate(()=>{const cs=[...document.querySelectorAll('.card')].find(c=>/تاریخچه/.test((c.querySelector('h3')||{}).textContent||''));const L=[...cs.querySelectorAll('.bp-trow')];return !/نسرین/.test(L[L.length-1].textContent);}),'role denied ⇒ the «case started» history entry does not name the starter');
 // کاربر: مجاز خاص بر نقش مقدم است
 await pg.evaluate(()=>{DB.set('users',DB.get('users',[]).map(u=>u.id==='ue'?{...u,cinfo:{starter:true}}:u));});
 T=await taskInfo();ok(T.some(x=>/نسرین کارمندی/.test(x)),'user-specific «allowed» overrides the role');
 await pg.evaluate(()=>{DB.set('users',DB.get('users',[]).map(u=>{if(u.id!=='ue')return u;const {cinfo,...r}=u;return r;}));});
 // ربات: کارت وظیفه
 const bot=await pg.evaluate(async n=>{window.__calls=[];botCall=async(p,m,b)=>{__calls.push({m,b});return {message_id:1};};DB.set('telegram',{enabled:true,token:'T'});
   DB.set('tgsubs',[{id:901,name:'کاربر ربات',roles:[n],active:true,p:'telegram'}]);const sb=DB.get('tgsubs',[])[0],u=subUser(sb);
   const c=casesAll().find(x=>x.id===__cid),t=c.tasks.find(x=>x.status==='open');
   await deskTaskCard(901,u,deskAccess(sb),c.id,t.id);const a=__calls.pop().b.text;
   DB.set('roles',DB.get('roles',[]).map(r=>r.name===n?{...r,cinfo:{starter:false}}:r));
   await deskTaskCard(901,u,deskAccess(sb),c.id,t.id);const b=__calls.pop().b.text;return {a,b};},R.mgr);
 console.log(JSON.stringify(bot.a).slice(0,300));
 ok(/نسرین کارمندی/.test(bot.a)&&/nasrin\.k/.test(bot.a),'bot task card lists the starter in case information');
 ok(!/شروع‌کنندهٔ پرونده|nasrin/.test(bot.b),'bot: hidden when the subscriber\'s role is denied');
 // صفحهٔ دسترسی نقش‌ها: زبانهٔ «اطلاعات پرونده»
 await pg.evaluate(()=>setSession('ua'));
 await pg.evaluate(id=>{location.hash='#/racl/'+id;},R.empId);await pg.waitForTimeout(600);
 await pg.click('.acc-tabs [data-tab="cinfo"]');await pg.waitForTimeout(200);
 ok(await pg.locator('.acc-tabs [data-tab="cinfo"]').textContent()==='اطلاعات پرونده','role access page has the «case information» tab');
 ok(!(await pg.locator('input.acc-cstarter').isChecked()),'checkbox reflects the denied role');
 await pg.click('label:has(input.acc-cstarter)');await pg.waitForTimeout(200);
 ok(await pg.evaluate(n=>!(DB.get('roles',[]).find(r=>r.name===n).cinfo),R.emp),'checking it allows again (back to the default, nothing stored)');
 await pg.click('label:has(input.acc-cstarter)');await pg.waitForTimeout(200);
 ok(await pg.evaluate(n=>DB.get('roles',[]).find(r=>r.name===n).cinfo.starter===false,R.emp),'unchecking denies the role');
 await pg.screenshot({path:SHOTS+'/cinfo.png'});
 // دسترسی کاربران
 await pg.evaluate(()=>{location.hash='#/uacl/ue';});await pg.waitForTimeout(600);
 await pg.click('.acc-tabs [data-tab="cinfo"]');await pg.waitForTimeout(200);
 const opt=await pg.$eval('.acc-r select.acl-sel',s=>s.options[0].textContent);
 ok(/طبق نقش \(غیرمجاز\)/.test(opt),'user access tab shows «by role (denied)» '+opt);
 await pg.selectOption('.acc-r select.acl-sel','1');await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>userById('ue').cinfo.starter===true&&caseStarterOK(userById('ue'))),'user-specific «allowed» is saved and applies');
 ok(await pg.locator('.acc-reset').count()===1,'counts as a user-specific setting (reset button shown)');
 await pg.click('.acc-reset');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>!userById('ue').cinfo),'«remove all specific access» clears it');
 // پیش‌فرض برای نقش‌های بدون تنظیم و بدون ورود
 ok(await pg.evaluate(()=>caseStarterOK(userById('um'))===false&&caseStarterOK(userById('ua'))===true),'multi-check: denied role ⇒ hidden; other roles default allowed');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
