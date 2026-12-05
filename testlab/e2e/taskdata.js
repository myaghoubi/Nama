// داده‌های وظیفه (1.12.0؛ workflowpatterns.com): پیش‌پر WDP-9/27، پیش‌شرط WDP-34/35/39، شرط ثبت WDP-36/37، شرط «پر است/خالی است»
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));const toasts=[];pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'f1',title:'درخواست',fields:[{id:'amt',label:'مبلغ',type:'number'},{id:'ttl',label:'عنوان',type:'text'}]},
     {id:'f2',title:'تأیید',fields:[{id:'amt2',label:'مبلغ',type:'number'},{id:'ttl2',label:'عنوان',type:'text'},{id:'ok',label:'تأیید شد',type:'text'}]},
     {id:'f3',title:'قرارداد',fields:[{id:'no',label:'شماره قرارداد',type:'text'}]}];
   const T=(id,label,formId,o)=>({id,type:'task',label,formId,roles:['کارشناس'],...o});
   DB.set('processes',[{id:'p1',name:'p1',status:'active',version:1,xml:blankXml('p1','x'),nodes:[{id:'s',type:'start'},T('a','ثبت','f1'),{id:'g',type:'and'},
     T('b','تأیید','f2',{prefill:true,post:'مبلغ <= 1000 && تأیید شد پر است'}),T('c','پرداخت','f1',{pre:'شماره قرارداد پر است'}),T('d','قرارداد','f3'),{id:'j',type:'and'},{id:'e',type:'end'}],
     edges:[{id:'1',from:'s',to:'a'},{id:'2',from:'a',to:'g'},{id:'3',from:'g',to:'b'},{id:'4',from:'g',to:'c'},{id:'5',from:'g',to:'d'},{id:'6',from:'b',to:'j'},{id:'7',from:'c',to:'j'},{id:'8',from:'d',to:'j'},{id:'9',from:'j',to:'e'}]},
     {id:'p2',name:'p2',status:'active',version:1,xml:blankXml('p2','x'),nodes:[{id:'s',type:'start'},T('c','پرداخت','f1',{pre:'شماره قرارداد پر است'}),{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'c'},{id:'2',from:'c',to:'e'}]}]);});
 ok(await pg.evaluate(()=>{const p=parseCond('عنوان پر است && مبلغ خالی است');return !!p&&evalCond(p,{'عنوان':'x'})&&!evalCond(p,{'عنوان':'x','مبلغ':5})&&!evalCond(parseCond('فهرست پر است'),{'فهرست':[]});}),'conditions: «پر است / خالی است» (data existence)');
 const cid=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('u1'));completeTask(c,c.tasks[0],userById('u1'),{amt:2500,ttl:'خرید لپ‌تاپ'});return c.id;});
 const G=()=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),cid);
 let c=await G();const pay=c.tasks.find(t=>t.label==='پرداخت');
 ok(pay.wait==='شماره قرارداد پر است'&&!await pg.evaluate(t=>canAct(t,userById('u1')),pay),'task waits for its precondition and is not actionable (WDP-34)');
 // صفحهٔ وظیفهٔ «تأیید»: پیش‌پر از اطلاعات پرونده
 await pg.evaluate(([cid,tid])=>{location.hash=`#/task/${cid}/${tid}`;},[cid,c.tasks.find(t=>t.label==='تأیید').id]);await pg.waitForTimeout(700);
 const vals=await pg.evaluate(()=>[...document.querySelectorAll('main input')].map(i=>i.value));
 ok(vals.includes('2500')&&vals.includes('خرید لپ‌تاپ'),'task form prefilled from case data (WDP-9/27) '+JSON.stringify(vals));
 // شرط ثبت: مبلغ 2500 > 1000 ⇒ ثبت نمی‌شود
 await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(400);
 c=await G();ok(c.tasks.find(t=>t.label==='تأیید').status==='open'&&/شرط ثبت/.test(await pg.evaluate(()=>document.body.innerText)),'postcondition blocks submission (WDP-37)');
 const inputs=pg.locator('main input');await inputs.nth(0).fill('900');await inputs.nth(2).fill('بله');
 await pg.click('button:has-text("ثبت و ادامهٔ فرایند")');await pg.waitForTimeout(500);
 c=await G();ok(c.tasks.find(t=>t.label==='تأیید').status==='done'&&c.vars['مبلغ']==900,'edited prefilled values submitted once postcondition holds');
 // انجام «قرارداد» ⇒ پیش‌شرط «پرداخت» برقرار
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label==='قرارداد'),userById('u1'),{no:'Q-12'});},cid);
 c=await G();const pay2=c.tasks.find(t=>t.label==='پرداخت');
 ok(!pay2.wait&&await pg.evaluate(t=>canAct(t,userById('u1')),pay2),'precondition met by other task data → task becomes actionable (WDP-39)');
 await pg.evaluate(id=>{const c=casesAll().find(x=>x.id===id);completeTask(c,c.tasks.find(t=>t.label==='پرداخت'),userById('u1'),{amt:900});},cid);
 c=await G();ok(c.status==='completed','case completes');
 // بن‌بست پیش‌شرط
 const c2=await pg.evaluate(()=>startCase(DB.get('processes',[])[1],userById('u1')).id);
 const s2=await pg.evaluate(id=>casesAll().find(x=>x.id===id).status,c2);ok(s2==='error','unsatisfiable precondition with nothing else running is reported as an error');
 // اعتبارسنجی و طراح
 ok(await pg.evaluate(()=>validateModel({nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'x',formId:'f1',roles:['کارشناس'],pre:'%%',post:'مبلغ >'},{id:'e',type:'end'}],edges:[{id:'1',from:'s',to:'t'},{id:'2',from:'t',to:'e'}]}).errors.filter(e=>/قابل تفسیر نیست/.test(e)).length===2),'validation rejects malformed pre/postconditions');
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});await pg.waitForTimeout(2500);
 const tid=await pg.evaluate(()=>{const bp=window.__bpEd;const el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask')[1];bp.get('selection').select(el);return el.id;});await pg.waitForTimeout(600);
 await pg.locator('label.chk:has-text("پر کردن فرم از اطلاعات")').locator('input').check();await pg.waitForTimeout(400);
 const pre=pg.locator('input[placeholder="مثلاً: شماره قرارداد پر است"]');await pre.fill('مدت مرخصی > 3');await pre.dispatchEvent('change');await pg.waitForTimeout(1500);
 const n=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return (p.draft||p).nodes.find(x=>x.id===id);},tid);
 ok(n.prefill===true&&n.pre==='مدت مرخصی > 3','designer saves prefill and precondition');
 await pg.locator('.bp-props').screenshot({path:SHOTS+'/taskdata_props.png'}).catch(()=>{});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
