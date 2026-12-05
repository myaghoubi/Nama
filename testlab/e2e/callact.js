// فراخوانی فرایند (1.18.0؛ workflowpatterns.com WCP-22، WDP-10/11): زیرپرونده، نگاشت ورودی/خروجی، بازگشت، لغو
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fa',title:'درخواست',fields:[{id:'m',label:'مبلغ',type:'number'}]},{id:'fb',title:'ارزیابی',fields:[{id:'r',label:'نتیجه',type:'text'}]}];
   const X=id=>({xml:blankXml(id,'x'),status:'active',version:1});
   DB.set('processes',[
     {id:'main',name:'اصلی',...X('main'),nodes:[{id:'s',type:'start'},{id:'t1',type:'task',label:'درخواست',formId:'fa',roles:['کارشناس']},{id:'cl',type:'call',label:'ارزیابی',proc:'sub',callIn:'مبلغ ارزیابی = {مبلغ} * 2',callOut:'نتیجهٔ ارزیابی = {نتیجه}'},{id:'t2',type:'task',label:'نهایی',formId:'fb',roles:['کارشناس']},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'t1'},{id:'2',from:'t1',to:'cl'},{id:'3',from:'cl',to:'t2'},{id:'4',from:'t2',to:'e'}]},
     {id:'sub',name:'ارزیابی',...X('sub'),nodes:[{id:'s',type:'start'},{id:'te',type:'task',label:'ارزیابی کارشناس',formId:'fb',roles:['کارشناس'],prefill:true},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'te'},{id:'2',from:'te',to:'e'}]},
     {id:'rec',name:'بازگشتی',...X('rec'),nodes:[{id:'s',type:'start'},{id:'a',type:'auto',label:'شمارش',calc:'n = {n} + 1'},{id:'x',type:'xor'},{id:'cl',type:'call',proc:'rec',callIn:'n = {n}',callOut:'n = {n}'},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'a'},{id:'2',from:'a',to:'x'},{id:'3',from:'x',to:'cl',label:'n < 3'},{id:'4',from:'x',to:'e',label:'پیش‌فرض'},{id:'5',from:'cl',to:'e'}]}]);});
 const r=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('u1'));completeTask(c,c.tasks[0],userById('u1'),{m:500});const P=casesAll().find(x=>x.id===c.id),ch=casesAll().find(x=>x.callParent&&x.callParent.case===c.id);
   return {pid:P.id,pst:P.status,calls:P.calls.length,ch:ch&&{id:ch.id,vars:ch.vars,st:ch.status,open:ch.tasks.filter(t=>t.status==='open').length}};});
 ok(r.pst==='open'&&r.calls===1&&r.ch&&r.ch.vars['مبلغ ارزیابی']===1000&&r.ch.open===1,'call activity starts a child case with mapped input; caller waits (WDP-10) '+JSON.stringify(r.ch&&r.ch.vars));
 const r2=await pg.evaluate(([pid,cid])=>{const ch=casesAll().find(x=>x.id===cid);completeTask(ch,ch.tasks[0],userById('u1'),{r:'مثبت'});const P=casesAll().find(x=>x.id===pid);return {v:P.vars,open:P.tasks.filter(t=>t.status==='open').map(t=>t.label),calls:P.calls.length,chst:casesAll().find(x=>x.id===cid).status};},[r.pid,r.ch.id]);
 ok(r2.chst==='completed'&&r2.calls===0&&r2.v['نتیجهٔ ارزیابی']==='مثبت'&&r2.open.join()==='نهایی','child completion returns mapped data and resumes caller (WDP-11)');
 const r3=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[]).find(p=>p.id==='rec'),userById('u1'),{vars:{n:0}});const x=casesAll().find(y=>y.id===c.id);return {st:x.status,n:x.vars.n,depth:casesAll().filter(y=>y.processId==='rec').length};});
 ok(r3.st==='completed'&&r3.n===3&&r3.depth===3,'recursion: a process calling itself (WCP-22) '+JSON.stringify(r3));
 // لغو زیرپرونده ⇒ پروندهٔ فراخواننده خطا
 const ids=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('u1'));completeTask(c,c.tasks[0],userById('u1'),{m:1});return {p:c.id,ch:casesAll().find(x=>x.callParent&&x.callParent.case===c.id).id};});
 await pg.evaluate(id=>{location.hash='#/case/'+id;},ids.ch);await pg.waitForTimeout(800);
 ok(/فراخوانی‌شده از/.test(await pg.evaluate(()=>document.body.innerText)),'child case page links to its caller');
 await pg.click('button:has-text("لغو پرونده")');await pg.waitForTimeout(500);
 const pst=await pg.evaluate(id=>{const x=casesAll().find(y=>y.id===id);return [x.status,x.error];},ids.p);ok(pst[0]==='error'&&/لغو شد/.test(pst[1]),'cancelling the child stops the caller with an error');
 ok(await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'x',formId:'fa',roles:['کارشناس']},{id:'c',type:'call',proc:'nope'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'c'},{id:'3',from:'c',to:'e'}]}).errors.some(e=>/فراخوانی‌شده/.test(e))),'validation: missing called process');
 // طراح
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});await pg.waitForTimeout(2500);
 const nid=await pg.evaluate(()=>{const bp=window.__bpEd,el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask')[0];const nw=bp.get('bpmnReplace').replaceElement(el,{type:'bpmn:CallActivity'});bp.get('selection').select(nw);return nw.id;});await pg.waitForTimeout(600);
 await pg.locator('.bp-props select').first().selectOption('sub');await pg.waitForTimeout(1500);
 const n=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return (p.draft||p).nodes.find(x=>x.id===id);},nid);ok(n&&n.type==='call'&&n.proc==='sub','designer: call activity with selected process saved');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
