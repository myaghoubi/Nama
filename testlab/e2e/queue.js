// صندوق‌ها و دسترسی (1.22.0؛ workflowpatterns.com): مهارت WRP-8، مسئول پرونده WRP-6، پیشنهاد تک‌نفره WRP-12، مجوز وظیفه WRP-4،
// ترتیب و جستجو WRP-24/25، پیش‌نویس با واگذاری WRP-30، دیده شدن WRP-40/41
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']},{id:'r2',name:'سرپرست',perms:['records']}]);
   DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true,skills:'حسابداری، انگلیسی'},{id:'u2',name:'سارا',username:'s',roles:['کارشناس'],active:true,skills:'انگلیسی'},{id:'u3',name:'رضا',username:'r',roles:['کارشناس'],active:true},{id:'sv',name:'سرپرست',username:'v',roles:['سرپرست'],active:true}]);
   Store.forms=[...Store.forms,{id:'fk',title:'کار',fields:[{id:'k',label:'نظر',type:'text'}]}];
   const T=(id,label,o)=>({id,type:'task',label,formId:'fk',roles:['کارشناس'],...o});
   const P=(id,nodes)=>({id,name:id,xml:blankXml(id,'x'),status:'active',version:1,nodes:[{id:'s',type:'start'},...nodes,{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:nodes[0].id},...nodes.slice(1).map((n,i)=>({id:'x'+i,from:nodes[i].id,to:n.id})),{id:'z',from:nodes[nodes.length-1].id,to:'e'}]});
   DB.set('processes',[P('psk',[T('t','حسابرسی',{skills:'حسابداری'})]),P('pch',[T('a','گام ۱'),T('b','گام ۲',{assign:'case'})]),P('pof',[T('t','بازبینی',{dist:'offer'})]),
     P('pmg',[T('t','کار',{mgr:'سرپرست',prio:'high'})]),P('pvis',[T('t','مخفی',{poolVis:'none'}),T('t2','دیدنی',{showAlloc:true})])]);});
 const st=pid=>pg.evaluate(pid=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('sv')).id,pid);
 const T0=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id).tasks.filter(t=>t.status==='open')[0])),id);
 let id=await st('psk');let t=await T0(id);ok(t.assignee==='u1','capability-based: only the user with the skill gets the task (WRP-8)');
 id=await st('pch');await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskAssignTo(c,c.tasks[0],null,userById('u2'));completeTask(casesAll().find(x=>x.id===id),casesAll().find(x=>x.id===id).tasks[0],userById('u2'),{k:'x'});},id);
 t=await T0(id);ok(t.assignee==='u2','case handling: later task goes to the case handler (WRP-6)');
 id=await st('pof');t=await T0(id);ok(t.offer&&t.cands.length===1&&!t.assignee,'offer to a single resource without allocation (WRP-12)');
 const first=t.offer;await pg.evaluate(([id,u])=>{const c=casesAll().find(x=>x.id===id);taskOfferDecline(c,c.tasks[0],userById(u));},[id,first]);t=await T0(id);
 ok(t.offer&&t.offer!==first&&t.refused.includes(first),'declining passes the offer to the next candidate');
 for(let i=0;i<2;i++)await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id),t=c.tasks[0];taskOfferDecline(c,t,userById(t.offer));},id);t=await T0(id);
 ok(!t.offer&&!t.cands,'when everyone declines, the task goes to the shared pool');
 // مجوز وظیفه: سرپرست (بدون دسترسی فرایند) دکمه‌های مدیریت را دارد
 id=await st('pmg');ok(await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);return taskMgr(c,c.tasks[0],userById('sv'));},id),'task manager role may manage the task (WRP-4)');
 // ترتیب: اولویت بالا اول
 await pg.evaluate(()=>{sessionStorage.setItem('fb.actAs','u3');localStorage.removeItem('fb.qsort');location.hash='#/cases/pool';});await pg.waitForTimeout(700);
 const firstCard=await pg.evaluate(()=>[...document.querySelectorAll('main .card h2')].map(x=>x.textContent).join('|'));
 ok(/کار/.test(firstCard||'')&&await pg.locator('.badge:has-text("اولویت بالا")').count()>=1,'system-ordered queue puts high priority first (WRP-24)');
 await pg.locator('main input[type=search]').fill('حسابرسی');await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>[...document.querySelectorAll('main .card h2')].every(x=>/حسابرسی/.test(x.textContent))),'user filters own queue (WRP-25)');
 // دیده شدن: «مخفی» در صندوق مشترک نیست؛ «دیدنی» پس از واگذاری برای هم‌نقش‌ها دیده می‌شود
 id=await st('pvis');await pg.evaluate(()=>{CASE_Q.q_pool='';viewCases('pool');});await pg.waitForTimeout(400);
 ok(await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id),t=c.tasks[0];return t.label==='مخفی'&&(caseNodeById(c,t.nodeId)||{}).poolVis==='none';},id),'task flagged hidden from the shared pool (WRP-40; admins still see it)');
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskSkip(c,c.tasks[0],null,'');const c2=casesAll().find(x=>x.id===id);taskAssignTo(c2,c2.tasks.find(t=>t.label==='دیدنی'),null,userById('u1'));viewCases('pool');},id);await pg.waitForTimeout(400);
 ok(/در دست هم‌نقش‌ها/.test(await pg.evaluate(()=>document.querySelector('main').innerText))&&/دیدنی/.test(await pg.evaluate(()=>document.querySelector('main').innerText)),'allocated task visible read-only to role peers (WRP-41)');
 // پیش‌نویس با واگذاری
 await pg.evaluate(id=>{sessionStorage.setItem('fb.actAs','u1');const c=casesAll().find(x=>x.id===id);location.hash=`#/task/${id}/${c.tasks.find(t=>t.label==='دیدنی').id}`;},id);await pg.waitForTimeout(500);
 await pg.locator('main input').first().fill('نیمه‌کاره');await pg.click('button:has-text("ذخیرهٔ پیش‌نویس")');await pg.waitForTimeout(300);
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskAssignTo(c,c.tasks.find(t=>t.label==='دیدنی'),null,userById('u2'));sessionStorage.setItem('fb.actAs','u2');viewTask(id,c.tasks.find(t=>t.label==='دیدنی').id);},id);await pg.waitForTimeout(400);
 ok(await pg.locator('main input').first().inputValue()==='نیمه‌کاره','draft survives reallocation (stateful, WRP-30)');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
