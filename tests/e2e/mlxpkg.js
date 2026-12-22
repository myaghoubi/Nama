// سامانهٔ آزمایشی مدل یادگیر (1.34.0): نصب بسته و داده‌های آزمایشی، حدود ۲۵ رکورد در هر فرم، مدل‌های آموزش‌دیده و دستیار کاربر، حذف داده‌ها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{location.hash='#/packages';});await pg.waitForTimeout(800);
 ok(/سامانهٔ آزمایشی مدل یادگیر/.test(await pg.textContent('#app')),'the test system is listed in «packaging and installing systems»');
 const r=await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='mlx');await installSystem(sy);return await demoInstall(sy);});
 console.log(JSON.stringify(r));
 const S=await pg.evaluate(()=>{const fs=['mlx_leave_req','mlx_leave_mgr','mlx_leave_hr'];return {recs:fs.map(f=>recordsOf(f).length),proc:DB.get('processes',[]).some(p=>p.id==='mlx_leave'&&p.sys==='mlx'),cases:DB.get('cases',[]).filter(c=>c.demo==='mlx').length};});
 console.log(JSON.stringify(S));
 ok(S.proc&&S.cases===28&&S.recs.every(n=>n>=20&&n<=30),'one process; about 25 records in each form ('+S.recs.join('/')+')');
 const M=await pg.evaluate(()=>{const all=DB.get('mlModels',{}),o={};['req','mgr','hr'].forEach(t=>{const m=all['mlx_leave|'+t];o[t]=m?Object.fromEntries(Object.values(m.fields).map(F=>[F.label,F.kind==='skip'?'skip':Math.round(F.models[F.best].err*100)])):null;});return {o,cfg:Object.fromEntries(Object.entries(DB.get('mlCfg',{})).map(([k,v])=>[k,v.mode]))};});
 console.log(JSON.stringify(M));
 ok(M.o.req&&M.o.mgr&&M.o.hr,'models trained for all three tasks');
 ok(M.o.mgr['اولویت رسیدگی']===0&&M.o.mgr['نتیجه بررسی مدیر واحد']<=15&&M.o.hr['وضعیت حقوق']===0,'rule-based fields learned with low error');
 ok(M.o.mgr['یادداشت مدیر؟']==='skip'&&M.o.hr['شمارهٔ ثبت']==='skip','free-text fields reported as not learnable');
 ok(M.cfg['mlx_leave|mgr']==='assist'&&M.cfg['mlx_leave|hr']==='assist','tasks set to «user assistant»');
 // دستیار کاربر روی پروندهٔ تازه
 const id=await pg.evaluate(()=>{const p=DB.get('processes',[]).find(x=>x.id==='mlx_leave'),u=DB.get('users',[]).find(x=>x.demo==='mlx');const c=startCase(p,u);const cc=casesAll().find(x=>x.id===c.id),t=cc.tasks.find(t=>t.status==='open');
   const f=getForm(t.formId),d={};f.fields.forEach(x=>{d[x.id]={'نوع مرخصی':'استعلاجی','تعداد روز':3,'واحد':'فنی','سابقهٔ خدمت (سال)':8}[x.label];});completeTask(cc,t,u,d);return c.id;});
 const tid=await pg.evaluate(id=>casesAll().find(x=>x.id===id).tasks.find(t=>t.status==='open').id,id);
 await pg.evaluate(([c,t])=>{location.hash='#/task/'+c+'/'+t;},[id,tid]);await pg.waitForTimeout(900);
 const sg=await pg.evaluate(()=>({b:[...document.querySelectorAll('.ml-badge')].length,sel:[...document.querySelectorAll('select')].map(s=>s.selectedOptions[0]&&s.selectedOptions[0].textContent).join('|'),rad:[...document.querySelectorAll('input[type=radio]:checked')].map(i=>(i.closest('label')||i.parentElement).textContent.trim()).join('|')}));
 console.log(JSON.stringify(sg));ok(sg.b>=2&&/فوری/.test(sg.sel)&&/تأیید/.test(sg.rad),'new case: manager form pre-filled by the model (urgent, approve)');
 // گزارش در طراح
 await pg.evaluate(()=>{location.hash='#/process/mlx_leave';});await pg.waitForTimeout(2500);await pg.click('button:has-text("گزارش خطای مدل‌ها")');await pg.waitForSelector('.ml-tbl');
 ok(await pg.locator('.ml-task').count()===3&&await pg.locator('.ml-tbl').count()===3,'designer error report shows the three trained tasks');
 await pg.keyboard.press('Escape');
 // حذف داده‌های آزمایشی ⇒ مدل‌ها هم پاک می‌شوند
 const after=await pg.evaluate(()=>{demoRemove('mlx');const has=k=>Object.keys(DB.get(k,{})).some(x=>x.startsWith('mlx_leave|'));return {d:has('mlData'),m:has('mlModels'),c:has('mlCfg'),cases:DB.get('cases',[]).filter(c=>c.demo==='mlx').length};});
 ok(!after.d&&!after.m&&!after.c&&!after.cases,'removing the demo data also removes its training data and models');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
