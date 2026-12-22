// اجرای درهم WCP-17/40 و بخش بحرانی WCP-39 (1.15.0؛ workflowpatterns.com)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true},{id:'u2',name:'سارا',username:'s',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fq',title:'فرم',fields:[{id:'k',label:'نظر',type:'text'}]}];
   const T=(id,label,o)=>({id,type:'task',label,formId:'fq',roles:['کارشناس'],...o});
   DB.set('processes',[
     {id:'pi',name:'pi',status:'active',version:1,xml:blankXml('pi','x'),nodes:[{id:'s',type:'start'},{id:'g',type:'and',interleave:true},T('a','بازرسی'),T('a2','گزارش بازرسی'),T('b','آزمایش'),{id:'j',type:'and'},T('z','جمع‌بندی'),{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'a'},{id:'3',from:'a',to:'a2'},{id:'4',from:'a2',to:'j'},{id:'5',from:'g',to:'b'},{id:'6',from:'b',to:'j'},{id:'7',from:'j',to:'z'},{id:'8',from:'z',to:'e'}]},
     {id:'pc',name:'pc',status:'active',version:1,xml:blankXml('pc','x'),nodes:[{id:'s',type:'start'},{id:'g',type:'and'},T('c1','ویرایش متن',{cs:'قرارداد'}),T('c2','ویرایش پیوست',{cs:'قرارداد'}),T('n','کار آزاد'),{id:'j',type:'and'},{id:'e',type:'end'}],
      edges:[{id:'1',from:'s',to:'g'},{id:'2',from:'g',to:'c1'},{id:'3',from:'g',to:'c2'},{id:'4',from:'g',to:'n'},{id:'5',from:'c1',to:'j'},{id:'6',from:'c2',to:'j'},{id:'7',from:'n',to:'j'},{id:'8',from:'j',to:'e'}]}]);});
 const id=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1')).id);
 const G=()=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 let c=await G();ok(c.tasks.filter(t=>t.cs==='il:g').length===2&&!c.tasks.find(t=>t.label==='جمع‌بندی'),'interleaved branch tasks share a group; join task outside it');
 const tid=l=>c.tasks.find(t=>t.label===l).id;
 const open=async(l,u)=>{await pg.evaluate(([id,t,u])=>{sessionStorage.setItem('fb.actAs',u);history.replaceState(null,'',`#/task/${id}/${t}`);viewTask(id,t);},[id,tid(l),u]);await pg.waitForTimeout(500);return pg.evaluate(()=>document.querySelector('main').innerText);};
 let txt=await open('بازرسی','u1');ok(/ثبت و ادامهٔ فرایند/.test(await pg.evaluate(()=>document.body.innerText)),'first task opens and takes the lock');
 txt=await open('آزمایش','u2');ok(/در حال انجام است/.test(txt)&&/علی/.test(txt),'other interleaved task waits while the first is in progress (WCP-17/40)');
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label==='بازرسی'),userById('u1'),{k:'x'});},id);c=await G();
 txt=await open('آزمایش','u2');ok(/ثبت و ادامهٔ فرایند/.test(await pg.evaluate(()=>document.body.innerText)),'after completion the other task can start');
 txt=await open('گزارش بازرسی','u1');ok(/در حال انجام است/.test(txt),'next task of the first branch now waits for «آزمایش» (one at a time, order free)');
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label==='آزمایش'),userById('u2'),{k:'x'});completeTask(casesAll().find(x=>x.id===id),casesAll().find(x=>x.id===id).tasks.find(t=>t.label==='گزارش بازرسی'),userById('u1'),{k:'y'});},id);
 c=await G();ok(c.tasks.some(t=>t.label==='جمع‌بندی'&&t.status==='open')&&!c.tasks.find(t=>t.label==='جمع‌بندی').cs,'branches join normally; task after join is free');
 // قفل منقضی / وظیفهٔ معلق آزاد می‌شود
 const id2=await pg.evaluate(()=>startCase(DB.get('processes',[])[1],userById('u1')).id);
 const r=await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id),t1=c.tasks.find(t=>t.label==='ویرایش متن'),t2=c.tasks.find(t=>t.label==='ویرایش پیوست'),n=c.tasks.find(t=>t.label==='کار آزاد');
   const a=lockTake(c,t1,userById('u1')),b=!lockTake(c,t2,userById('u2')),free=!n.cs;
   taskSuspend(c,t1,userById('u1'),true);const afterSusp=!lockHolder(casesAll().find(x=>x.id===id),t2);
   return {a,b,free,afterSusp};},id2);
 ok(r.a&&r.b&&r.free,'critical section: same-named tasks exclude each other, unrelated task is free (WCP-39)');
 ok(r.afterSusp,'suspending the holder releases the critical section');
 ok(await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id),t2=c.tasks.find(t=>t.label==='ویرایش پیوست'),t1=c.tasks.find(t=>t.label==='ویرایش متن');taskSuspend(c,t1,null,false);
   lockTake(c,t1,null);c.locks[t1.cs].at=Date.now()-3*36e5;return !lockHolder(c,t2);},id2),'stale lock (abandoned page) expires after 2 hours');
 // طراح
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_purchase')||all.find(y=>y.nodes.some(n=>n.type==='and'));x.status='draft';DB.set('processes',all);window.__pid=x.id;location.hash='#/process/'+x.id;});await pg.waitForTimeout(2500);
 const hasAnd=await pg.evaluate(()=>{const bp=window.__bpEd,el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:ParallelGateway')[0];if(!el)return false;bp.get('selection').select(el);return el.id;});await pg.waitForTimeout(500);
 if(hasAnd){await pg.locator('label.chk:has-text("اجرای درهم")').locator('input').check();await pg.waitForTimeout(1500);
   const n=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===window.__pid);return (p.draft||p).nodes.find(x=>x.id===id);},hasAnd);ok(n&&n.interleave===true,'designer saves interleaved routing on a parallel gateway');}
 else ok(false,'sample with a parallel gateway not found');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
