// انجام دوباره WRP-34، پیشاپیش WRP-35، انباشته WRP-38، زنجیره‌ای WRP-39 (1.20.0؛ workflowpatterns.com)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true},{id:'u2',name:'سارا',username:'s',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fa',title:'ثبت',fields:[{id:'m',label:'مبلغ',type:'number'}]},{id:'fb',title:'تأیید',fields:[{id:'r',label:'نظر',type:'text'}]}];
   DB.set('processes',[{id:'p',name:'p',xml:blankXml('p','x'),status:'active',version:1,nodes:[{id:'s',type:'start'},{id:'t1',type:'task',label:'ثبت',formId:'fa',roles:['کارشناس'],assign:'initiator'},{id:'t2',type:'task',label:'تأیید',formId:'fb',roles:['کارشناس'],assign:'initiator'},{id:'t3',type:'task',label:'بایگانی',formId:'fb',roles:['کارشناس'],assign:'initiator'},{id:'e',type:'end'}],
     edges:[{id:'1',from:'s',to:'t1'},{id:'2',from:'t1',to:'t2'},{id:'3',from:'t2',to:'t3'},{id:'4',from:'t3',to:'e'}]}]);});
 const st=()=>pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u1')).id);
 const G=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const id=await st();
 // پیشاپیش: «بایگانی» را قبل از رسیدن پر کن
 const cands=await pg.evaluate(id=>{sessionStorage.setItem('fb.actAs','u1');return predoCands(casesAll().find(x=>x.id===id),userById('u1')).map(n=>n.label);},id);
 ok(cands.join()==='تأیید,بایگانی','future tasks offered for pre-do');
 await pg.evaluate(id=>{location.hash=`#/task/${id}/pre-t3`;},id);await pg.waitForTimeout(600);
 await pg.locator('main input').first().fill('بایگانی شد');await pg.click('button:has-text("ذخیرهٔ پیشاپیش")');await pg.waitForTimeout(400);
 let c=await G(id);ok(c.predo&&c.predo.t3&&c.predo.t3.data.r==='بایگانی شد','pre-do stored on the case');
 // زنجیره‌ای: ثبت «ثبت» ⇒ «تأیید» همین پرونده خودکار باز می‌شود
 await pg.evaluate(()=>localStorage.setItem('fb.chain','1'));
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);location.hash=`#/task/${id}/${c.tasks[0].id}`;},id);await pg.waitForTimeout(600);
 await pg.locator('main input').first().fill('500');await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(700);
 c=await G(id);const t2=c.tasks.find(t=>t.label==='تأیید');ok(await pg.evaluate(()=>location.hash)===`#/task/${id}/${t2.id}`,'chained execution opens the next task of the same case (WRP-39)');
 await pg.locator('main input').first().fill('خوب');await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(700);
 c=await G(id);ok(c.status==='completed'&&c.tasks.find(t=>t.label==='بایگانی').predone&&c.vars['نظر']==='بایگانی شد','pre-done task completes automatically when reached (WRP-35)');
 // انجام دوباره
 await pg.evaluate(()=>localStorage.setItem('fb.chain','0'));
 const id2=await st();await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks[0],userById('u1'),{m:100});},id2);
 await pg.evaluate(id=>{location.hash='#/case/'+id;},id2);await pg.waitForTimeout(700);
 ok(await pg.locator('a:has-text("انجام دوباره (ویرایش)")').count()===1,'case page offers redo for own completed task');
 await pg.click('a:has-text("انجام دوباره (ویرایش)")');await pg.waitForTimeout(500);
 const v0=await pg.locator('main input').first().inputValue();await pg.locator('main input').first().fill('150');await pg.click('button:has-text("ثبت ویرایش")');await pg.waitForTimeout(500);
 c=await G(id2);const rec=await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);return recordsOf('fa').find(r=>r.id===c.tasks[0].recordId).data.m;},id2);
 ok(v0==='100'&&c.vars['مبلغ']==150&&rec==150&&c.tasks[0].redoneAt&&c.tasks.filter(t=>t.label==='تأیید').length===1,'redo updates record and case data without re-routing (WRP-34)');
 // انباشته: سه پرونده در «ثبت» ⇒ دکمهٔ «انجام پشت سر هم»
 for(let i=0;i<2;i++)await st();
 await pg.evaluate(()=>{location.hash='#/cases/inbox';});await pg.waitForTimeout(700);
 const pileBtn=pg.locator('button:has-text("انجام پشت سر هم: «ثبت»")');ok(await pileBtn.count()===1,'inbox offers piled execution for repeated task');
 await pileBtn.click();await pg.waitForTimeout(500);
 const h0=await pg.evaluate(()=>location.hash);await pg.locator('main input').first().fill('10');await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(600);
 const h1=await pg.evaluate(()=>location.hash);const lbl=await pg.evaluate(()=>document.querySelector('header h1, .top h1, h1')&&document.querySelector('h1').textContent);
 ok(/#\/task\//.test(h1)&&h1!==h0,'piled execution moves straight to the next case’s same task (WRP-38)');
 await pg.locator('main input').first().fill('11');await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(600);
 const left=await pg.evaluate(()=>casesAll().filter(c=>c.status==='open').flatMap(c=>c.tasks).filter(t=>t.status==='open'&&t.label==='ثبت').length);ok(left===0&&/#\/case\//.test(await pg.evaluate(()=>location.hash)),'pile ends when no such work remains');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
