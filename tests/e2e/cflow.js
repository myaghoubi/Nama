// الگوهای کنترلی باقی‌مانده (1.24.0؛ workflowpatterns.com): WCP-13 تعداد ثابت، WCP-27 تکمیل نمونه‌ها، WCP-33 اتصال AND تعمیم‌یافته، WCP-38 ادغام همگام عمومی، WCP-41/42 ادغام و تقسیم رشته
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fc',title:'بررسی',fields:[{id:'k',label:'نتیجه',type:'text'},{id:'r',label:'تکرار',type:'text'}]}];
   const T=(id,label)=>({id,type:'task',label,formId:'fc',roles:['کارشناس']}),E=(a)=>a.map((x,i)=>({id:'e'+i,from:x[0],to:x[1],...(x[2]!=null?{label:x[2]}:{})}));
   const P=(id,nodes,edges)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes,edges:E(edges)});
   DB.set('processes',[
     P('fix',[{id:'s',type:'start'},{id:'sp',type:'dsplit',field:'',count:3},T('t1','داوری'),{id:'jn',type:'djoin',scope:'same',threshold:0},T('t2','جمع‌بندی'),{id:'e',type:'end'}],[['s','sp'],['sp','t1'],['t1','jn'],['jn','t2'],['t2','e']]),
     P('gand',[{id:'s',type:'start'},{id:'f',type:'and'},{id:'ta',type:'and',threads:2,tkind:'split'},{id:'tb',type:'and',threads:2,tkind:'split'},T('a','کار الف'),T('b','کار ب'),{id:'j',type:'and'},T('t2','جمع‌بندی'),{id:'e',type:'end'}],
       [['s','f'],['f','ta'],['f','tb'],['ta','a'],['tb','b'],['a','j'],['b','j'],['j','t2'],['t2','e']]),
     P('thr',[{id:'s',type:'start'},{id:'ts',type:'and',threads:3,tkind:'split'},T('a','کار رشته'),{id:'m',type:'and',threads:3,tkind:'merge'},T('t2','جمع‌بندی'),{id:'e',type:'end'}],[['s','ts'],['ts','a'],['a','m'],['m','t2'],['t2','e']]),
     P('orl',[{id:'s',type:'start'},{id:'o1',type:'or'},T('a','کار الف'),T('b','کار ب'),{id:'oj',type:'or'},T('t2','جمع‌بندی'),{id:'x',type:'xor'},{id:'e',type:'end'}],
       [['s','o1'],['o1','a'],['o1','b'],['a','oj'],['b','oj'],['oj','t2'],['t2','x'],['x','oj','تکرار = بله'],['x','e','']]),
     P('vc',[{id:'s',type:'start'},{id:'f',type:'and'},{id:'o1',type:'or'},{id:'o2',type:'or'},{id:'x1',type:'xor'},{id:'x2',type:'xor'},{id:'e1',type:'end'},{id:'e2',type:'end'}],
       [['s','f'],['f','o1'],['f','o2'],['o1','x1'],['x1','o2','نتیجه = ۱'],['x1','e1',''],['o2','x2'],['x2','o1','نتیجه = ۲'],['x2','e2','']])]);});
 const st=pid=>pg.evaluate(pid=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1')).id,pid);
 const C=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const kids=id=>pg.evaluate(id=>casesAll().filter(x=>x.parentId===id).map(x=>({id:x.id,st:x.status,no:x.vars['شمارهٔ نسخه']})),id);
 const doT=(cid,label,data={k:'ok'})=>pg.evaluate(([cid,label,data])=>{const c=casesAll().find(x=>x.id===cid);const t=c.tasks.find(t=>t.status==='open'&&t.label===label);if(!t)return false;completeTask(c,t,userById('u1'),data);return true;},[cid,label,data]);
 const open=(c,l)=>c.tasks.filter(t=>t.status==='open'&&t.label===l).length,done=(c,l)=>c.tasks.filter(t=>t.status==='done'&&t.label===l).length;
 // WCP-13
 let id=await st('fix');let k=await kids(id);ok(k.length===3&&k.map(x=>x.no).sort().join()==='1,2,3','fixed-count split: 3 copies numbered 1..3 (WCP-13)');
 for(const x of k)await doT(x.id,'داوری');let p=await C(id);ok(p.status==='open'&&open(p,'جمع‌بندی')===1,'all fixed copies joined; parent continues');
 // WCP-27
 id=await st('fix');k=await kids(id);await doT(k[0].id,'داوری');
 await pg.evaluate(id=>splitComplete(casesAll().find(x=>x.id===id),userById('u1')),id);k=await kids(id);p=await C(id);
 ok(p.status==='open'&&open(p,'جمع‌بندی')===1&&k.filter(x=>x.st==='cancelled').length===2&&k.filter(x=>x.st==='merged').length===1,'complete MI: unfinished copies cancelled, parent continues with arrived one (WCP-27)');
 id=await st('fix');await pg.evaluate(id=>splitComplete(casesAll().find(x=>x.id===id),userById('u1')),id);p=await C(id);
 ok(p.status==='open'&&open(p,'جمع‌بندی')===1,'complete MI with no arrived copy continues from the join');
 // WCP-33 + WCP-42
 id=await st('gand');p=await C(id);ok(open(p,'کار الف')===2&&open(p,'کار ب')===2,'thread split: each branch runs twice (WCP-42)');
 await doT(id,'کار الف');await doT(id,'کار الف');await doT(id,'کار ب');p=await C(id);
 ok(open(p,'جمع‌بندی')===1&&(p.arrived.j||[]).length===1&&!((p.aq||{}).j||[]).length,'generalized AND-join: extra token queued and carried to the next round (WCP-33)');
 await doT(id,'کار ب');p=await C(id);ok(open(p,'جمع‌بندی')===2,'second round fires from the queued token');
 await doT(id,'جمع‌بندی');await doT(id,'جمع‌بندی');p=await C(id);ok(p.status==='completed','case completes after both rounds');
 // WCP-41
 id=await st('thr');p=await C(id);ok(open(p,'کار رشته')===3,'3 threads started');
 await doT(id,'کار رشته');await doT(id,'کار رشته');p=await C(id);ok(open(p,'جمع‌بندی')===0,'thread merge waits for all 3 threads');
 await doT(id,'کار رشته');p=await C(id);ok(open(p,'جمع‌بندی')===1,'thread merge continues once after 3 (WCP-41)');
 await doT(id,'جمع‌بندی');p=await C(id);ok(p.status==='completed','thread case completes');
 // WCP-38
 id=await st('orl');await doT(id,'کار الف');p=await C(id);ok(open(p,'جمع‌بندی')===0,'OR join in a loop waits for the other branch');
 await doT(id,'کار ب');p=await C(id);ok(open(p,'جمع‌بندی')===1,'OR join fires once both arrived');
 await doT(id,'جمع‌بندی',{k:'x',r:'بله'});p=await C(id);ok(open(p,'جمع‌بندی')===1&&done(p,'جمع‌بندی')===1,'loop back into the OR join fires again alone (WCP-38)');
 await doT(id,'جمع‌بندی',{k:'x',r:'خیر'});p=await C(id);ok(p.status==='completed','loop exits and case completes');
 id=await st('vc');p=await C(id);ok(p.status==='completed'&&p.history.some(h=>/منتظر یکدیگر/.test(h.msg||h.text||JSON.stringify(h))),'vicious circle of OR joins resolved');
 // رابط: دکمهٔ تکمیل نمونه‌ها
 id=await st('fix');await pg.evaluate(id=>{location.hash='#/case/'+id;},id);await pg.waitForTimeout(800);
 await pg.click('button:has-text("تکمیل نمونه‌ها")');await pg.waitForTimeout(500);p=await C(id);ok(p.status==='open'&&open(p,'جمع‌بندی')===1,'case page: complete-instances button');
 // طراح: رشته‌ها روی دروازهٔ موازی
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_purchase')||all.find(y=>y.nodes.some(n=>n.type==='and'));x.status='draft';DB.set('processes',all);window.__pid=x.id;location.hash='#/process/'+x.id;});await pg.waitForTimeout(2500);
 const gid=await pg.evaluate(()=>{const bp=window.__bpEd,el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:ParallelGateway')[0];if(!el)return false;bp.get('selection').select(el);return el.id;});await pg.waitForTimeout(500);
 await pg.locator('.field:has(.lbl:text-is("رشته‌ها (در یک مسیر)")) select').selectOption('merge');await pg.waitForTimeout(400);
 await pg.locator('.field:has(.lbl:text-is("تعداد رشته‌ها")) input').fill('3');await pg.locator('.field:has(.lbl:text-is("تعداد رشته‌ها")) input').dispatchEvent('change');await pg.waitForTimeout(1500);
 const nd=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===window.__pid);return (p.draft||p).nodes.find(x=>x.id===id);},gid);
 ok(nd&&nd.threads===3&&nd.tkind==='merge','designer saves thread merge on a parallel gateway');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
