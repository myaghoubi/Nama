// انتخاب معوق WCP-16 و نقطهٔ عطف WCP-18 (1.14.0؛ workflowpatterns.com)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fq',title:'فرم',fields:[{id:'k',label:'نظر',type:'text'}]}];
   const T=(id,label,o)=>({id,type:'task',label,formId:'fq',roles:['کارشناس'],...o});
   DB.set('processes',[
     {id:'pd',name:'pd',status:'active',version:1,xml:blankXml('pd','x'),nodes:[{id:'s',type:'start'},T('t0','ارسال پیشنهاد'),{id:'g',type:'evgw',label:'پاسخ'},T('acc','پاسخ مشتری'),T('cal','تماس تلفنی'),{id:'tm',type:'timer',label:'۷ روز',dur:7*1440},T('fu','پیگیری'),{id:'e',type:'end'},{id:'e2',type:'end'}],
      edges:[{id:'1',from:'s',to:'t0'},{id:'2',from:'t0',to:'g'},{id:'3',from:'g',to:'acc'},{id:'4',from:'g',to:'cal'},{id:'5',from:'g',to:'tm'},{id:'6',from:'acc',to:'e'},{id:'7',from:'cal',to:'e'},{id:'8',from:'tm',to:'fu'},{id:'9',from:'fu',to:'e2'}]},
     {id:'pm',name:'pm',status:'active',version:1,xml:blankXml('pm','x'),nodes:[{id:'s',type:'start'},{id:'g',type:'and'},T('a','آماده‌سازی'),T('rev','بازبینی'),T('chg','اصلاح سفارش',{ms:'rev'}),{id:'j',type:'or'},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'a'},{id:'3',from:'g',to:'chg'},{id:'4',from:'a',to:'rev'},{id:'5',from:'rev',to:'j'},{id:'6',from:'chg',to:'j'},{id:'7',from:'j',to:'e'}]}]);});
 const st=pid=>pg.evaluate(pid=>{const c=startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1'));if(pid==='pd')completeTask(c,c.tasks[0],userById('u1'),{k:'x'});return c.id;},pid);
 const G=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const done=(id,l)=>pg.evaluate(([id,l])=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label===l&&t.status==='open'),userById('u1'),{k:'y'});},[id,l]);
 let id=await st('pd');let c=await G(id);
 ok(c.tasks.filter(t=>t.status==='open'&&t.dc).length===2&&c.timers.length===1&&c.timers[0].dc,'deferred choice offers all alternatives at once (tasks + timer)');
 await done(id,'تماس تلفنی');c=await G(id);
 ok(c.status==='completed'&&c.tasks.find(t=>t.label==='پاسخ مشتری').status==='cancelled'&&!c.timers.length,'first completed alternative wins; others withdrawn (WCP-16)');
 id=await st('pd');await pg.evaluate(()=>timersTick(Date.now()+8*864e5));c=await G(id);
 ok(c.tasks.filter(t=>t.dc).every(t=>t.status==='cancelled')&&c.tasks.some(t=>t.label==='پیگیری'&&t.status==='open'),'timer firing first wins and cancels the task alternatives');
 id=await st('pd');await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);taskSkip(c,c.tasks.find(t=>t.label==='پاسخ مشتری'),userById('u1'),'');},id);c=await G(id);
 ok(c.tasks.find(t=>t.label==='تماس تلفنی').status==='cancelled'&&!c.timers.length,'skipping an alternative also decides the choice');
 // نقطهٔ عطف
 id=await st('pm');c=await G(id);const chg=c.tasks.find(t=>t.label==='اصلاح سفارش');
 ok(chg.msHold&&!await pg.evaluate(t=>canAct(t,userById('u1')),chg),'milestone not reached: task waits (WCP-18)');
 await done(id,'آماده‌سازی');c=await G(id);const chg2=c.tasks.find(t=>t.label==='اصلاح سفارش');
 ok(!chg2.msHold&&await pg.evaluate(t=>canAct(t,userById('u1')),chg2),'milestone active: task can be done while «بازبینی» is open');
 await done(id,'بازبینی');c=await G(id);
 ok(c.tasks.find(t=>t.label==='اصلاح سفارش').status==='cancelled'&&c.status==='completed','milestone passed: task withdrawn, case completes');
 // در جریان بودن نقطهٔ عطف ⇒ انجام وظیفه ممکن
 id=await st('pm');await done(id,'آماده‌سازی');await done(id,'اصلاح سفارش');await done(id,'بازبینی');c=await G(id);
 ok(c.status==='completed'&&c.tasks.find(t=>t.label==='اصلاح سفارش').status==='done','task performed within the milestone window');
 // اعتبارسنجی
 const v=await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'g',type:'evgw'},{id:'x',type:'xor'},{id:'t',type:'task',label:'x',formId:'fq',roles:['کارشناس'],ms:'nope'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'x'},{id:'3',from:'g',to:'t'},{id:'4',from:'x',to:'e',label:'پیش‌فرض'},{id:'5',from:'t',to:'e'}]}).errors.join('|'));
 ok(/مستقیم به یک وظیفهٔ کاربر یا رویداد تایمر/.test(v)&&/نقطهٔ عطف/.test(v),'validation: deferred-choice targets and milestone step');
 // طراح: اتصال دروازهٔ رویدادمحور به وظیفهٔ کاربر مجاز است
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});await pg.waitForTimeout(2500);
 const r=await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry'),gw=reg.filter(e=>/Gateway$/.test(e.type))[0];
   const nw=bp.get('bpmnReplace').replaceElement(gw,{type:'bpmn:EventBasedGateway'});const ut=reg.filter(e=>e.type==='bpmn:UserTask')[0];
   return {rule:bp.get('rules').allowed('connection.create',{source:nw,target:ut}),type:nw.type};});
 ok(r.type==='bpmn:EventBasedGateway'&&r.rule&&r.rule.type==='bpmn:SequenceFlow','designer: event-based gateway may connect to a user task');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
