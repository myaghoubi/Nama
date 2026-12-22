// عملیات وظیفه (1.09.0؛ workflowpatterns.com): واگذاری مدیر WRP-31، تفویض WRP-27، تعلیق/ادامه WRP-32، ارجاع با انتقال WRP-28، رد کردن WRP-33، لغو وظیفه WCP-19
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.type()==='prompt'?d.accept('دلیل آزمون'):d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']},{id:'r2',name:'مدیر',perms:['records','process']}]);
   DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['کارشناس'],active:true},{id:'u2',name:'سارا',username:'sara',roles:['کارشناس'],active:true},{id:'u3',name:'رضا',username:'reza',roles:[],active:true},{id:'m1',name:'مدیر بخش',username:'boss',roles:['مدیر'],active:true}]);
   const f={id:'fq',title:'بررسی',fields:[{id:'ok',label:'نظر',type:'text'}]};Store.forms=[...Store.forms,f];
   DB.set('processes',[
     {id:'p1',name:'آزمون عملیات',status:'active',version:1,xml:blankXml('p1','x'),nodes:[{id:'s',type:'start'},{id:'t1',type:'task',label:'بررسی اول',formId:'fq',roles:['کارشناس'],sla:2,escH:1,escRole:'مدیر',escMode:'move'},{id:'tb',type:'boundary',host:'t1',dur:600,cancel:true},{id:'t2',type:'task',label:'بررسی دوم',formId:'fq',roles:['کارشناس']},{id:'e',type:'end'},{id:'e2',type:'end'}],
      edges:[{id:'a',from:'s',to:'t1'},{id:'b',from:'t1',to:'t2'},{id:'c',from:'t2',to:'e'},{id:'d',from:'tb',to:'e2'}]},
     {id:'p2',name:'آزمون موازی',status:'active',version:1,xml:blankXml('p2','x'),nodes:[{id:'s',type:'start'},{id:'g1',type:'and'},{id:'ta',type:'task',label:'الف',formId:'fq',roles:['کارشناس']},{id:'tx',type:'task',label:'ب',formId:'fq',roles:['کارشناس']},{id:'g2',type:'or'},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'g1'},{id:'2',from:'g1',to:'ta'},{id:'3',from:'g1',to:'tx'},{id:'4',from:'ta',to:'g2'},{id:'5',from:'tx',to:'g2'},{id:'6',from:'g2',to:'e'}]}]);});
 const G=(id)=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(c=>c.id===id))),id);
 const cid=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1')).id);
 let c=await G(cid);const tid=c.tasks[0].id;ok(c.tasks[0].status==='open'&&!c.tasks[0].assignee,'task in shared pool');
 // واگذاری مدیر به هر کاربر فعال (حتی بدون نقش)
 await pg.evaluate(([cid,tid])=>{const c=casesAll().find(x=>x.id===cid),t=c.tasks.find(x=>x.id===tid);taskAssignTo(c,t,userById('m1'),userById('u1'));},[cid,tid]);
 c=await G(cid);ok(c.tasks[0].assignee==='u1','admin reassigns task (WRP-31)');
 // تفویض
 await pg.evaluate(([cid,tid])=>{const c=casesAll().find(x=>x.id===cid),t=c.tasks.find(x=>x.id===tid);taskAssignTo(c,t,userById('u1'),userById('u3'),'delegate');},[cid,tid]);
 c=await G(cid);ok(c.tasks[0].assignee==='u3'&&c.tasks[0].delegatedBy.id==='u1','assignee delegates to a colleague (WRP-27)');
 ok(await pg.evaluate(([cid,tid])=>{const t=casesAll().find(x=>x.id===cid).tasks.find(x=>x.id===tid);return canAct(t,userById('u3'))&&!canAct(t,userById('u1'));},[cid,tid]),'delegate can act, delegator cannot');
 // تعلیق: قابل انجام نیست، یادآوری/تایمر اجرا نمی‌شود، ادامه ⇒ مهلت و تایمر به اندازهٔ تعلیق جلو می‌روند
 const due0=c.tasks[0].due,tm0=c.timers[0].due;
 await pg.evaluate(([cid,tid])=>{const c=casesAll().find(x=>x.id===cid),t=c.tasks.find(x=>x.id===tid);taskSuspend(c,t,userById('u3'),true);},[cid,tid]);
 ok(await pg.evaluate(([cid,tid])=>!canAct(casesAll().find(x=>x.id===cid).tasks.find(x=>x.id===tid),userById('u3')),[cid,tid]),'suspended task not actionable (WRP-32)');
 await pg.evaluate(()=>{slaTick(Date.now()+20*36e5);timersTick(Date.now()+20*36e5);});c=await G(cid);
 ok(c.tasks[0].status==='open'&&!c.tasks[0].remAt&&!c.tasks[0].escAt&&c.timers.length===1,'no reminder, escalation or timer while suspended');
 await pg.evaluate(([cid,tid])=>{const cs=DB.get('cases',[]);cs.find(x=>x.id===cid).tasks.find(x=>x.id===tid).suspAt=Date.now()-36e5;DB.set('cases',cs);},[cid,tid]);
 await pg.evaluate(([cid,tid])=>{const c=casesAll().find(x=>x.id===cid),t=c.tasks.find(x=>x.id===tid);taskSuspend(c,t,userById('u3'),false);},[cid,tid]);
 c=await G(cid);ok(Math.abs(c.tasks[0].due-due0-36e5)<3000&&Math.abs(c.timers[0].due-tm0-36e5)<3000&&!c.tasks[0].suspAt,'resume shifts due and boundary timer by the suspended time');
 // ارجاع با انتقال
 await pg.evaluate(()=>slaTick(Date.now()+5*36e5));c=await G(cid);
 ok(c.tasks[0].escalated&&c.tasks[0].roles.join()==='مدیر'&&!c.tasks[0].assignee,'overdue task moved to escalation role pool (WRP-28)');
 ok(await pg.evaluate(([cid,tid])=>{const t=casesAll().find(x=>x.id===cid).tasks.find(x=>x.id===tid);return canAct(t,userById('m1'))&&!canAct(t,userById('u3'));},[cid,tid]),'escalation role can act, previous assignee cannot');
 // رابط کاربری پرونده: دکمه‌های مدیر
 await pg.evaluate(id=>{try{sessionStorage.setItem('fb.actAs','m1');}catch{}location.hash='#/case/'+id;},cid);await pg.waitForTimeout(900);
 const btns=await pg.evaluate(()=>[...document.querySelectorAll('.bp-trow button')].map(x=>x.textContent));
 ok(['واگذاری…','رد کردن (Skip)','لغو وظیفه','تعلیق'].every(x=>btns.includes(x)),'case page shows admin task operations '+JSON.stringify(btns));
 await pg.evaluate(()=>{try{closeDrawer();}catch{}});await pg.locator('.card:has(h3:has-text("وظایف"))').screenshot({path:SHOTS+'/taskops_case.png'});
 // رد کردن از رابط ⇒ وظیفهٔ بعدی
 await pg.click('.bp-trow button:has-text("رد کردن (Skip)")');await pg.waitForTimeout(600);
 c=await G(cid);ok(c.tasks[0].status==='skipped'&&c.tasks[0].skipWhy==='دلیل آزمون'&&c.tasks.length===2&&c.tasks[1].status==='open'&&!c.timers.length,'skip continues the flow without a form and clears its timer (WRP-33)');
 // لغو وظیفهٔ دوم ⇒ پرونده تمام
 await pg.click('.bp-trow button:has-text("لغو وظیفه")');await pg.waitForTimeout(600);
 c=await G(cid);ok(c.tasks[1].status==='cancelled'&&c.status==='completed','cancelling the last task ends its path; case completes (WCP-19)');
 ok(await pg.locator('text=رد شد').count()>0&&await pg.locator('text=لغو شد').count()>0,'statuses shown on the case page');
 // موازی + OR: لغو یک شاخه ⇒ دروازهٔ OR منتظر آن نمی‌ماند
 const c2=await pg.evaluate(()=>startCase(DB.get('processes',[])[1],userById('u1')).id);
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskCancel(c,c.tasks.find(t=>t.label==='الف'),userById('m1'),'');},c2);
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label==='ب'),userById('u1'),{ok:'x'});},c2);
 c=await G(c2);ok(c.status==='completed','OR-join proceeds after one branch is cancelled');
 // کارتابل: دکمهٔ تفویض و تعلیق برای وظیفهٔ خود
 const c3=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('u1'));taskAssignTo(c,c.tasks[0],userById('m1'),userById('u1'));return c.id;});
 await pg.evaluate(()=>{sessionStorage.setItem('fb.actAs','u1');location.hash='#/cases/inbox';});await pg.waitForTimeout(800);
 const ib=await pg.evaluate(()=>[...document.querySelectorAll('.card button')].map(x=>x.textContent));
 ok(ib.includes('تفویض')&&ib.includes('تعلیق')&&!ib.includes('لغو وظیفه'),'inbox: delegate + suspend for own task, no admin ops '+JSON.stringify(ib));
 await pg.click('.card button:has-text("تعلیق")');await pg.waitForTimeout(500);
 ok(await pg.locator('.card .badge:has-text("معلق")').count()>0,'suspended badge in inbox');
 await pg.evaluate(id=>{location.hash='#/task/'+id+'/'+casesAll().find(x=>x.id===id).tasks[0].id;},c3);await pg.waitForTimeout(500);
 ok(await pg.locator('text=معلق است').count()>0,'suspended task page explains it');
 await pg.screenshot({path:SHOTS+'/taskops_inbox.png'});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
