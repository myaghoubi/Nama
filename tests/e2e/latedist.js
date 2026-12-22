// توزیع زودهنگام WRP-18، دیرهنگام/ظرفیت WRP-20، شروع خودکار WRP-36/37 (1.21.0؛ workflowpatterns.com)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']},{id:'r2',name:'مدیر',perms:['records']}]);
   DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true,cap:1},{id:'u2',name:'سارا',username:'s',roles:['کارشناس'],active:true,cap:1},{id:'m1',name:'مدیر',username:'m',roles:['مدیر'],active:true}]);
   Store.forms=[...Store.forms,{id:'fk',title:'کار',fields:[{id:'k',label:'نظر',type:'text'}]}];
   const T=(id,label,o)=>({id,type:'task',label,formId:'fk',roles:['کارشناس'],...o});
   DB.set('processes',[{id:'pd',name:'pd',xml:blankXml('pd','x'),status:'active',version:1,nodes:[{id:'s',type:'start'},T('t','بررسی',{dist:'rr'}),{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'e'}]},
     {id:'pa',name:'pa',xml:blankXml('pa','x'),status:'active',version:1,nodes:[{id:'s',type:'start'},T('a','گام اول',{assign:'initiator',autostart:true}),T('b','گام دوم',{assign:'initiator',autostart:true}),{id:'m',type:'task',label:'تأیید مدیر',formId:'fk',roles:['مدیر']},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'a'},{id:'2',from:'a',to:'b'},{id:'3',from:'b',to:'m'},{id:'4',from:'m',to:'e'}]}]);});
 const assignees=await pg.evaluate(()=>[0,1,2].map(()=>startCase(DB.get('processes',[])[0],userById('m1'))).map(c=>casesAll().find(x=>x.id===c.id).tasks[0].assignee||'-'));
 ok(assignees[0]&&assignees[1]&&assignees[0]!==assignees[1]&&assignees[2]==='-','with cap=1 the third task is not allocated to a full user (WRP-20) '+assignees);
 const third=await pg.evaluate(()=>casesAll().filter(c=>c.processId==='pd').pop().tasks[0]);ok(third.cands&&third.cands.length===2,'it waits in the shared pool');
 // برداشتن با ظرفیت پر رد می‌شود
 await pg.evaluate(()=>{sessionStorage.setItem('fb.actAs','u1');location.hash='#/cases/pool';});await pg.waitForTimeout(600);
 await pg.click('button:has-text("برداشتن و انجام")');await pg.waitForTimeout(400);
 ok(!(await pg.evaluate(()=>casesAll().filter(c=>c.processId==='pd').pop().tasks[0].assignee)),'claim refused while at capacity');
 await pg.evaluate(()=>{const c=casesAll().find(x=>x.processId==='pd'&&x.tasks[0].assignee==='u1');completeTask(c,c.tasks[0],userById('u1'),{k:'x'});location.hash='#/cases/inbox';});await pg.waitForTimeout(300);
 await pg.evaluate(()=>{location.hash='#/cases/pool';});await pg.waitForTimeout(500);await pg.click('button:has-text("برداشتن و انجام")');await pg.waitForTimeout(400);
 ok((await pg.evaluate(()=>casesAll().filter(c=>c.processId==='pd').pop().tasks[0].assignee))==='u1','after finishing a task the user can claim again');
 // شروع خودکار: شروع پرونده از صفحه ⇒ فرم گام اول باز؛ ثبت ⇒ گام دوم خودکار باز
 await pg.evaluate(()=>{const us=DB.get('users',[]);us.forEach(u=>delete u.cap);DB.set('users',us);sessionStorage.setItem('fb.actAs','u1');localStorage.setItem('fb.chain','0');});
 const land=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[1],userById('u1'));return {h:caseLanding(c,userById('u1')),id:c.id,t:c.tasks[0].id};});
 ok(land.h===`#/task/${land.id}/${land.t}`,'starting a case lands on its autostart task (WRP-36)');
 await pg.evaluate(h=>{location.hash=h;},land.h);await pg.waitForTimeout(600);await pg.locator('main input').first().fill('x');await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(600);
 const t2=await pg.evaluate(id=>casesAll().find(x=>x.id===id).tasks.find(t=>t.label==='گام دوم').id,land.id);
 ok(await pg.evaluate(()=>location.hash)===`#/task/${land.id}/${t2}`,'next autostart task for the same user opens immediately');
 // کارهای پیش رو برای مدیر
 await pg.evaluate(()=>{sessionStorage.setItem('fb.actAs','m1');location.hash='#/cases/soon';});await pg.waitForTimeout(700);
 ok(/تأیید مدیر/.test(await pg.evaluate(()=>document.querySelector('main').innerText))&&await pg.locator('a:has-text("انجام پیشاپیش")').count()>=1,'upcoming work shown before it is enabled (WRP-18)');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
