// وظیفهٔ خودکار (1.13.0؛ workflowpatterns.com WRP-11، WDP-32/33): محاسبه، متن، round، خطا، طراح
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 const ev=await pg.evaluate(()=>({a:calcExpr('{a} * ({b} + 2) / 4',{a:'۱۰',b:6}),r:calcExpr('round({a} / 3, 2)',{a:10}),t:calcExpr('سلام {a}',{a:1}),z:calcExpr('{a}/0',{a:1}),
   run:calcRun('جمع = {x} + {y}\nدو برابر = {جمع} * 2\nعنوان = درخواست {نام} ({جمع})',{x:2,y:'3',نام:'علی'}),bad:calcParse('بدون مساوی').err}));
 ok(ev.a===20&&ev.r===3.33&&ev.t===null&&ev.z===null,'expression evaluator: Persian digits, precedence, round, text → null, ÷0 → null');
 ok(ev.run['جمع']===5&&ev.run['دو برابر']===10&&ev.run['عنوان']==='درخواست علی (5)'&&!!ev.bad,'lines run in order, later lines see earlier results, text templates');
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'f1',title:'سفارش',fields:[{id:'q',label:'تعداد',type:'number'},{id:'p',label:'قیمت واحد',type:'number'}]},{id:'f2',title:'تأیید',fields:[{id:'k',label:'نظر',type:'text'}]}];
   DB.set('processes',[{id:'p1',name:'p1',status:'active',version:1,xml:blankXml('p1','x'),nodes:[{id:'s',type:'start'},{id:'t1',type:'task',label:'سفارش',formId:'f1',roles:['کارشناس']},
     {id:'au',type:'auto',label:'محاسبهٔ مبلغ',calc:'مبلغ کل = {تعداد} * {قیمت واحد}\nسطح = تأیید مدیر'},{id:'x',type:'xor'},{id:'t2',type:'task',label:'تأیید مدیر',formId:'f2',roles:['کارشناس']},{id:'e',type:'end'}],
     edges:[{id:'1',from:'s',to:'t1'},{id:'2',from:'t1',to:'au'},{id:'3',from:'au',to:'x'},{id:'4',from:'x',to:'t2',label:'مبلغ کل > 1000'},{id:'5',from:'x',to:'e',label:'پیش‌فرض'},{id:'6',from:'t2',to:'e'}]},
     {id:'p2',name:'p2',status:'active',version:1,xml:blankXml('p2','x'),nodes:[{id:'s',type:'start'},{id:'au',type:'auto',label:'خراب',calc:'غلط'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'au'},{id:'2',from:'au',to:'e'}]}]);});
 const r=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('u1'));completeTask(c,c.tasks[0],userById('u1'),{q:3,p:500});const x=casesAll().find(y=>y.id===c.id);return {v:x.vars,t:x.tasks.map(t=>[t.label,t.status,!!t.auto]),id:x.id};});
 ok(r.v['مبلغ کل']===1500&&r.v['سطح']==='تأیید مدیر'&&r.t.some(t=>t[0]==='محاسبهٔ مبلغ'&&t[1]==='done'&&t[2])&&r.t.some(t=>t[0]==='تأیید مدیر'&&t[1]==='open'),'automatic task computes case data without a user and routing uses it (WRP-11) '+JSON.stringify(r.v));
 const r2=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[1],userById('u1'));return casesAll().find(y=>y.id===c.id).status;});ok(r2==='error','malformed calculation stops the case with an error');
 ok(await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'x',formId:'f1',roles:['کارشناس']},{id:'a',type:'auto',calc:'خراب'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'a'},{id:'3',from:'a',to:'e'}]}).errors.some(e=>/محاسبه/.test(e))),'validation flags malformed calculation');
 await pg.evaluate(id=>{location.hash='#/case/'+id;},r.id);await pg.waitForTimeout(800);
 ok(/وظیفهٔ خودکار · مبلغ کل = 1500/.test(await pg.evaluate(()=>document.body.innerText)),'case page shows automatic task results');
 // طراح: تبدیل وظیفهٔ کاربر به وظیفهٔ خودکار
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});await pg.waitForTimeout(2500);
 const rep=await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry'),el=reg.filter(e=>e.type==='bpmn:UserTask')[0],pm=bp.get('popupMenu');pm.open(el,'bpmn-replace',{x:100,y:100});const t=[...document.querySelectorAll('.djs-popup .entry')].map(x=>x.title||x.textContent.trim());pm.close();
   const nw=bp.get('bpmnReplace').replaceElement(el,{type:'bpmn:ScriptTask'});bp.get('selection').select(nw);return {t,id:nw.id};});
 await pg.waitForTimeout(600);
 ok(rep.t.includes('وظیفهٔ خودکار (محاسبه)')&&await pg.locator('.bp-props textarea').count()===1,'designer: user task ↔ automatic task, calculation editor shown '+JSON.stringify(rep.t));
 await pg.locator('.bp-props textarea').fill('مجموع = {مدت مرخصی} + 1');await pg.locator('.bp-props textarea').dispatchEvent('change');await pg.waitForTimeout(1500);
 const n=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return (p.draft||p).nodes.find(x=>x.id===id);},rep.id);
 ok(n&&n.type==='auto'&&n.calc==='مجموع = {مدت مرخصی} + 1','calculation saved to the model');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
