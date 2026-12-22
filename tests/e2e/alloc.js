// قواعد تخصیص (1.10.0؛ workflowpatterns.com): مستقیم WRP-1، تفکیک وظایف WRP-5، تصادفی WRP-15، نوبتی WRP-16، کوتاه‌ترین صف WRP-17، سابقه‌محور WRP-9 + طراح
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);
   DB.set('users',['a','b','c'].map(x=>({id:'u'+x,name:'کاربر '+x,username:x,roles:['کارشناس'],active:true})).concat([{id:'ud',name:'مدیر',username:'d',roles:[],active:true}]));
   Store.forms=[...Store.forms,{id:'fq',title:'بررسی',fields:[{id:'ok',label:'نظر',type:'text'}]}];
   const P=(id,t2)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},{id:'t1',type:'task',label:'ثبت',formId:'fq',roles:['کارشناس']},{id:'t2',type:'task',label:'تأیید',formId:'fq',roles:['کارشناس'],...t2},{id:'e',type:'end'}],edges:[{id:'a',from:'s',to:'t1'},{id:'b',from:'t1',to:'t2'},{id:'c',from:'t2',to:'e'}]});
   DB.set('processes',[P('pd',{assign:'user',assignUser:'ud',roles:['کارشناس']}),P('ps',{sod:'t1'}),P('pr',{dist:'rr'}),P('pq',{dist:'short'}),P('pn',{dist:'random'}),P('ph',{dist:'hist'}),P('pss',{sod:'t1'})]);});
 // اجرای یک پرونده تا وظیفهٔ دوم: t1 را کاربر by انجام می‌دهد
 const run=(pid,by)=>pg.evaluate(([pid,by])=>{const c=startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('ua'));completeTask(c,c.tasks[0],userById(by),{ok:'x'});const x=casesAll().find(y=>y.id===c.id);return JSON.parse(JSON.stringify(x.tasks[1]));},[pid,by]);
 let t=await run('pd','ua');ok(t.assignee==='ud','direct allocation to a named user even without the role (WRP-1)');
 t=await run('ps','ub');ok(t.excl.join()==='ub'&&t.cands&&!t.cands.includes('ub')&&t.cands.length===2,'separation of duties: t1 performer excluded from t2 candidates (WRP-5)');
 ok(await pg.evaluate(t=>!canAct(t,userById('ub'))&&canAct(t,userById('ua')),t),'excluded user cannot act; others can');
 // تفویض به فرد مستثنا رد می‌شود
 ok(await pg.evaluate(()=>{const c=casesAll().filter(x=>x.processId==='ps').pop(),t=c.tasks[1];taskAssignTo(c,t,userById('ua'),userById('ua'));return !taskAssignTo(c,t,userById('ua'),userById('ub'),'delegate');}),'delegation to the excluded user is refused');
 const rr=[];for(let i=0;i<4;i++)rr.push((await run('pr','ua')).assignee);ok(rr.join()==='ua,ub,uc,ua','round robin cycles candidates (WRP-16) '+rr);
 // کوتاه‌ترین صف: ub و uc کار باز دارند (از نوبتی‌ها) ⇒ ...
 const load=await pg.evaluate(()=>{const L={};casesAll().forEach(x=>{if(x.status==='open')x.tasks.forEach(t=>{if(t.status==='open'&&t.assignee)L[t.assignee]=(L[t.assignee]||0)+1;});});return L;});
 t=await run('pq','ua');const min=Math.min(...['ua','ub','uc'].map(u=>load[u]||0));ok((load[t.assignee]||0)===min,'shortest queue picks the least loaded user (WRP-17) '+JSON.stringify(load)+' → '+t.assignee);
 t=await run('pn','ua');ok(['ua','ub','uc'].includes(t.assignee),'random allocation picks one candidate (WRP-15)');
 // سابقه: uc دو بار t2 فرایند ph را انجام داده
 for(let i=0;i<2;i++)await pg.evaluate(()=>{const c=startCase(DB.get('processes',[]).find(p=>p.id==='ph'),userById('ua'));completeTask(c,c.tasks[0],userById('ua'),{ok:'x'});const x=casesAll().find(y=>y.id===c.id);completeTask(x,x.tasks[1],userById(x.tasks[1].assignee===''?'uc':x.tasks[1].assignee),{ok:'y'});});
 const hist=await pg.evaluate(()=>{const n={};casesAll().filter(x=>x.processId==='ph').forEach(x=>{const t=x.tasks[1];if(t&&t.status==='done')n[t.doneBy.id]=(n[t.doneBy.id]||0)+1;});return n;});
 t=await run('ph','ua');const best=Object.entries(hist).sort((a,b)=>b[1]-a[1])[0][0];ok(t.assignee===best,'history-based picks the most experienced performer (WRP-9) '+JSON.stringify(hist)+' → '+t.assignee);
 // اعتبارسنجی مدل: کاربر مستقیم نامعتبر
 ok(await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'x',formId:'fq',roles:['کارشناس'],assign:'user',assignUser:'nope',sod:'zz'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'e'}]}).errors.filter(e=>/تخصیص مستقیم|تفکیک وظایف/.test(e)).length===2),'validation flags missing direct user and SoD step');
 // طراح: گزینه‌ها در پنل ویژگی‌ها
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});await pg.waitForTimeout(2500);
 const id=await pg.evaluate(()=>{const bp=window.__bpEd;const el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask')[1];bp.get('selection').select(el);return el.id;});await pg.waitForTimeout(600);
 const opts=await pg.evaluate(()=>[...document.querySelectorAll('select option')].map(o=>o.textContent));
 ok(opts.includes('یک کاربر مشخص (تخصیص مستقیم)')&&opts.includes('نوبتی (Round robin)')&&opts.some(o=>/^نه انجام‌دهندهٔ/.test(o)),'designer offers direct user, distribution and SoD options');
 const sel=pg.locator('select:has(option:has-text("نوبتی (Round robin)"))');await sel.selectOption('rr');await pg.waitForTimeout(1500);
 const saved=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return ((p.draft||p).nodes.find(n=>n.id===id)||{}).dist;},id);ok(saved==='rr','distribution rule saved in model');
 await pg.locator('.bp-props').screenshot({path:SHOTS+'/alloc_props.png'}).catch(()=>{});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
