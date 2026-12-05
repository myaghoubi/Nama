// نمونه‌های چندگانهٔ پویا (1.16.0؛ workflowpatterns.com): افزودن کپی در حین اجرا WCP-15، تجمیع جزئی Blocking WCP-34/36 و Cancelling WCP-35
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fl',title:'قلم',fields:[{id:'nm',label:'نام قلم',type:'text'}]},{id:'fo',title:'سفارش',fields:[{id:'it',label:'اقلام',type:'subform',subformId:'fl',multiple:true}]},{id:'fc',title:'بررسی',fields:[{id:'k',label:'نتیجه',type:'text'}]}];
   const P=(id,thr,mode)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},{id:'t0',type:'task',label:'ثبت سفارش',formId:'fo',roles:['کارشناس']},{id:'sp',type:'dsplit',field:'اقلام'},
     {id:'t1',type:'task',label:'بررسی قلم',formId:'fc',roles:['کارشناس']},{id:'jn',type:'djoin',scope:'same',threshold:thr,...(mode?{mode}:{})},{id:'t2',type:'task',label:'جمع‌بندی',formId:'fc',roles:['کارشناس']},{id:'e',type:'end'}],
     edges:[{id:'1',from:'s',to:'t0'},{id:'2',from:'t0',to:'sp'},{id:'3',from:'sp',to:'t1'},{id:'4',from:'t1',to:'jn'},{id:'5',from:'jn',to:'t2'},{id:'6',from:'t2',to:'e'}]});
   DB.set('processes',[P('pa',0),P('pb',2),P('pc',2,'cancel')]);});
 const st=pid=>pg.evaluate(pid=>{const c=startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1'));completeTask(c,c.tasks[0],userById('u1'),{it:[{nm:'الف'},{nm:'ب'},{nm:'ج'}]});return c.id;},pid);
 const kids=id=>pg.evaluate(id=>casesAll().filter(x=>x.parentId===id).map(x=>({id:x.id,st:x.status,item:(x.vars['نام قلم']||'')})),id);
 const doKid=(kid)=>pg.evaluate(k=>{const c=casesAll().find(x=>x.id===k);completeTask(c,c.tasks.find(t=>t.status==='open'),userById('u1'),{k:'ok'});},kid);
 const P=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 // ۱) افزودن کپی در حین اجرا؛ تجمیع کامل منتظر آن هم می‌ماند
 let id=await st('pa');let k=await kids(id);ok(k.length===3,'split into 3 copies');
 await pg.evaluate(id=>caseAddCopy(casesAll().find(x=>x.id===id),{nm:'د'},userById('u1')),id);
 k=await kids(id);ok(k.length===4&&k.some(x=>x.item==='د'&&x.st==='open'),'new copy added while running (WCP-15)');
 for(const x of k.slice(0,3))await doKid(x.id);let p=await P(id);ok(p.status==='split','full join still waits for the added copy');
 await doKid(k.find(x=>x.item==='د').id);p=await P(id);ok(p.status==='open'&&p.vars['اقلام'].length===4&&p.tasks.some(t=>t.label==='جمع‌بندی'&&t.status==='open'),'all 4 copies joined, parent continues');
 // ۲) تجمیع جزئی ۲ از ۳ (Blocking)
 id=await st('pb');k=await kids(id);await doKid(k[0].id);p=await P(id);ok(p.status==='split','partial join: 1 of 2 not enough');
 await doKid(k[1].id);p=await P(id);ok(p.status==='open'&&p.vars['اقلام'].length===2&&p.tasks.some(t=>t.label==='جمع‌بندی'),'partial join: parent continues after 2 of 3 (WCP-34)');
 await doKid(k[2].id);k=await kids(id);p=await P(id);ok(k.find(x=>x.id===k[2].id).st==='merged'&&p.vars['اقلام'].length===2&&p.tasks.filter(t=>t.label==='جمع‌بندی').length===1,'late copy absorbed without re-triggering or changing data');
 // افزودن کپی پس از تجمیع ممکن نیست
 ok(await pg.evaluate(id=>{try{caseAddCopy(casesAll().find(x=>x.id===id),{nm:'x'});return false;}catch(e){return true;}},id),'adding a copy after the join is refused');
 // ۳) Cancelling
 id=await st('pc');k=await kids(id);await doKid(k[0].id);await doKid(k[2].id);k=await kids(id);p=await P(id);
 ok(p.status==='open'&&k.find(x=>x.item==='ب').st==='cancelled','cancelling partial join cancels remaining copies (WCP-35)');
 // رابط: دکمهٔ افزودن کپی
 id=await st('pa');await pg.evaluate(id=>{location.hash='#/case/'+id;},id);await pg.waitForTimeout(800);
 await pg.click('button:has-text("افزودن کپی (قلم تازه)")');await pg.waitForTimeout(300);
 await pg.locator('dialog[open] input').first().fill('ه');await pg.click('dialog[open] button:has-text("افزودن")');await pg.waitForTimeout(500);
 k=await kids(id);ok(k.length===4&&k.some(x=>x.item==='ه'),'case page: admin adds a copy through the dialog');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
