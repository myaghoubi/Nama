// 1.95.0: «اقدام درون‌برنامه‌ای» — ویرایش و حذف رکوردهای فرم با شرط، تعریف نقش، ثبت/ویرایش کاربر (وضعیت، بله/تلگرام، نقش‌ها)؛
// اجرای آزمایشی نود بی‌اثر روی داده‌ها، و اجرای همان اقدام درون جعبهٔ شنی اجرای آزمایشی فرایند.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 const seed=()=>pg.evaluate(()=>{
   Store.forms=[...Store.forms.filter(f=>f.id!=='fR'),{id:'fR',title:'درخواست‌ها',fields:[{id:'n',label:'کد ملی',type:'text'},{id:'s',label:'وضعیت',type:'select',options:['باز','تأییدشده','بسته']},{id:'m',label:'مبلغ',type:'number'}]}];
   const R=Store.records;R.fR=[['111','باز',100],['222','باز',200],['111','بسته',300],['333','باز',50]].map(([n,s,m],i)=>({id:'r'+i,createdAt:1000+i,data:{n,s,m}}));Store.records=R;
   DB.set('roles',[...DB.get('roles',[]).filter(r=>!['دانشجو','متقاضی','داور همایش'].includes(r.name)),{id:'rS',name:'دانشجو',perms:[]},{id:'rA',name:'متقاضی',perms:[]}]);
   DB.set('users',[...DB.get('users',[]).filter(u=>u.username!=='0012'),{id:'u12',name:'سارا',username:'0012',roles:['متقاضی'],active:true}]);});
 await seed();
 const run=(op,inp,vars)=>pg.evaluate(async([op,inp,vars])=>{const c={id:'cx',no:1,vars:{...vars},history:[],tasks:[]};try{const out=await connRun({label:'t',conn:{c:'internal',op,in:inp}},{...vars},c);return {out,log:c.history.map(x=>x.text)};}catch(e){return {err:e.message};}},[op,inp,vars]);
 const recs=()=>pg.evaluate(()=>recordsOf('fR').map(r=>({id:r.id,...r.data})));
 // ۱) ویرایش با شرط بر اساس متغیر پرونده و مقدار خود رکورد
 let r=await run('upd',{form:'درخواست‌ها',where:'کد ملی = {کد ملی متقاضی} && وضعیت = باز',set:'وضعیت = تأییدشده\nمبلغ = {رکورد.مبلغ} * 2'},{'کد ملی متقاضی':'111'});
 let R=await recs();
 ok(r.out&&r.out['تعداد ویرایش‌شده']===1&&R.find(x=>x.id==='r0').s==='تأییدشده'&&R.find(x=>x.id==='r0').m===200&&R.find(x=>x.id==='r2').s==='بسته'&&R.find(x=>x.id==='r1').s==='باز','update: only the matching record (case variable in condition, {رکورد.مبلغ} in expression)');
 ok(r.log.some(t=>/۱ رکورد فرم «درخواست‌ها» ویرایش شد/.test(t)),'update is logged in the case history');
 r=await run('upd',{form:'fR',where:'وضعیت = باز',max:'فقط یک رکورد (جدیدترین)',set:'وضعیت = بسته'},{});R=await recs();
 ok(r.out['تعداد ویرایش‌شده']===1&&R.find(x=>x.id==='r3').s==='بسته'&&R.find(x=>x.id==='r1').s==='باز','«فقط یک رکورد» ⇒ only the newest match');
 r=await run('upd',{form:'fR',where:'وضعیت = باز',set:'فیلد ناموجود = ۱'},{});ok(/فیلد ناموجود/.test(r.err||''),'unknown target field ⇒ clear error');
 r=await run('upd',{form:'fR',where:'وضعیت باز',set:'وضعیت = بسته'},{});ok(/قابل تفسیر نیست/.test(r.err||''),'bad condition ⇒ clear error');
 r=await run('upd',{form:'فرم ناموجود',where:'a = 1',set:'b = 1'},{});ok(/پیدا نشد/.test(r.err||''),'unknown form ⇒ clear error');
 // ۲) حذف با شرط
 r=await run('del',{form:'درخواست‌ها',where:'مبلغ >= {حد}'},{'حد':'250'});R=await recs();
 ok(r.out['تعداد حذف‌شده']===1&&!R.some(x=>x.id==='r2')&&R.length===3,'delete: records matching «مبلغ >= {حد}» removed');
 r=await run('del',{form:'fR',where:'شناسهٔ رکورد = r1'},{});R=await recs();ok(r.out['تعداد حذف‌شده']===1&&!R.some(x=>x.id==='r1'),'delete by «شناسهٔ رکورد»');
 // ۳) نقش و کاربر
 r=await run('role',{name:'داور {همایش}'},{'همایش':'همایش'});
 ok(r.out['نقش تازه']==='بله'&&await pg.evaluate(()=>DB.get('roles',[]).some(x=>x.name==='داور همایش')),'define role (templated name)');
 r=await run('role',{name:'داور همایش'},{});ok(r.out['نقش تازه']==='خیر'&&await pg.evaluate(()=>DB.get('roles',[]).filter(x=>x.name==='داور همایش').length===1),'existing role is not duplicated');
 r=await run('user',{find:'{کد}',name:'{نام}',bale:'{بله}',tg:'778899',addRoles:'دانشجو، داور همایش',active:'فعال'},{'کد':'0099','نام':'علی رضایی','بله':'55001'});
 let U=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.username==='0099'));
 ok(r.out['کاربر تازه']==='بله'&&U&&U.name==='علی رضایی'&&U.bale==='55001'&&U.tg==='778899'&&U.roles.join('|')==='دانشجو|داور همایش'&&U.active===true,'create user with name, Bale/Telegram ids and roles');
 r=await run('user',{find:'0012',active:'غیرفعال',delRoles:'متقاضی',addRoles:'دانشجو',tg:'-'},{});U=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.username==='0012'));
 ok(r.out['کاربر تازه']==='خیر'&&U.active===false&&U.roles.join('|')==='دانشجو'&&!('tg' in U)&&U.name==='سارا','edit user: deactivate, remove from/assign to roles, «-» clears a field');
 r=await run('user',{find:'0012',addRoles:'نقش ناموجود'},{});ok(/تعریف نشده/.test(r.err||''),'unknown role ⇒ error (nothing saved)');
 r=await run('user',{find:'nobody',mode:'فقط ویرایش کاربر موجود',active:'فعال'},{});ok(/پیدا نشد/.test(r.err||''),'«فقط ویرایش» on a missing user ⇒ error');
 r=await run('user',{find:'0099',mode:'فقط ثبت کاربر تازه'},{});ok(/از پیش وجود دارد/.test(r.err||''),'«فقط ثبت» on an existing user ⇒ error');
 r=await run('user',{find:'0077',name:'کاربر رمزدار',password:'secret12'},{});U=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.username==='0077'));
 ok(U&&U.hash&&!JSON.stringify(U).includes('secret12'),'password is stored only as a credential hash');
 // ۴) اجرای آزمایشی نود: روی داده‌ها اثری ندارد
 await seed();const before=JSON.stringify(await recs());
 await pg.evaluate(()=>connTestDialog({c:'internal',op:'del',in:{form:'fR',where:'وضعیت = باز'}}));await pg.waitForTimeout(200);
 await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(500);
 const tx=await pg.textContent('dialog[open]');
 ok(/تعداد حذف‌شده = ۳|تعداد حذف‌شده = 3/.test(tx)&&/ذخیره نشد/.test(tx)&&JSON.stringify(await recs())===before,'node test run shows the result (3 would be deleted) but changes nothing');
 await pg.evaluate(()=>document.querySelector('dialog[open]').close());
 // ۵) پنل ویژگی‌ها: عملیات تازه در فهرست کانکتور
 const ops=await pg.evaluate(()=>connById('internal').ops.map(o=>o.label));
 ok(ops.some(t=>/ویرایش رکوردهای فرم/.test(t))&&ops.some(t=>/حذف رکوردهای فرم/.test(t))&&ops.some(t=>/تعریف نقش/.test(t))&&ops.some(t=>/ثبت یا ویرایش کاربر/.test(t)),'new operations listed: '+ops.length);
 ok(await pg.evaluate(()=>connValidate({label:'x',conn:{c:'internal',op:'upd',in:{form:'fR',where:'a = 1',set:'بدون مساوی'}}}).some(e=>/شکل «نام = عبارت»/.test(e))),'validation checks the per-record calculation lines');
 // ۶) فرایند واقعی: سرویس درون‌برنامه‌ای پس از شروع
 await pg.evaluate(()=>{const P={id:'pInt',name:'آزمون اقدام',status:'active',version:1,xml:blankXml('pInt','آزمون اقدام'),nodes:[{id:'S',type:'start'},{id:'A',type:'svc',label:'تأیید درخواست',conn:{c:'internal',op:'upd',in:{form:'fR',where:'کد ملی = {کد}',set:'وضعیت = تأییدشده'}}},{id:'E',type:'end'}],edges:[{id:'e1',from:'S',to:'A'},{id:'e2',from:'A',to:'E'}]};
   DB.set('processes',[...DB.get('processes',[]).filter(x=>x.id!=='pInt'),P]);window.__c=startCase(P,null,{vars:{'کد':'222'}}).id;});
 await pg.waitForTimeout(1500);
 const cs=await pg.evaluate(()=>{const c=casesAll().find(x=>x.id===window.__c);return {st:c.status,v:c.vars['تعداد ویرایش‌شده'],r1:recordsOf('fR').find(r=>r.id==='r1').data.s};});
 ok(cs.st==='completed'&&cs.v===1&&cs.r1==='تأییدشده','in a real case the action updates the record and the case continues to the end');
 // ۷) اجرای آزمایشی فرایند: اقدام در جعبهٔ شنی
 await seed();
 await pg.evaluate(()=>{const all=DB.get('processes',[]).filter(x=>x.id!=='pDbg');all.push({id:'pDbg',name:'آزمون جعبهٔ شنی',status:'draft',xml:blankXml('pDbg','آزمون جعبهٔ شنی'),nodes:[],edges:[]});DB.set('processes',all);location.hash='#/process/pDbg';});
  await pg.waitForSelector('.pdbg-open:not([disabled])',{timeout:15000});await pg.waitForTimeout(500);
 await pg.evaluate(()=>{const bp=window.__bpEd,ef=bp.get('elementFactory'),md=bp.get('modeling'),reg=bp.get('elementRegistry'),root=bp.get('canvas').getRootElement();
   const t=md.createShape(ef.createShape({type:'bpmn:ServiceTask'}),{x:320,y:120},root);md.updateProperties(t,{name:'حذف بازها','fb:conn':JSON.stringify({c:'internal',op:'del',in:{form:'fR',where:'وضعیت = باز'}}),'fb:url':'conn:internal/del'});
   md.connect(reg.get('Start_1'),t);md.connect(t,reg.get('End_1'));});
 await pg.waitForTimeout(800);await pg.click('.pdbg-open');await pg.waitForSelector('.pdbg .pdbg-work',{timeout:10000});await pg.waitForTimeout(500);
 ok(await pg.locator('.pdbg-svcrun').count()===1&&/جعبهٔ شنی اجرا می‌شود/.test(await pg.textContent('.pdbg-work')),'test run: in-app action offers «اجرای این اقدام» (no mock JSON needed)');
 await pg.click('.pdbg-svcrun');await pg.waitForTimeout(500);
 const sb=await pg.evaluate(()=>({sandbox:pdbgRead(PDBG,()=>recordsOf('fR').length),done:/پرونده به پایان رسید/.test(document.querySelector('.pdbg-work').textContent),v:pdbgRead(PDBG,()=>pdbgMain(PDBG).vars['تعداد حذف‌شده'])}));
 ok(sb.sandbox===1&&sb.done&&sb.v===3,'the action ran in the sandbox (3 deleted there) and the case finished');
 await pg.click('.pdbg-close');await pg.waitForTimeout(300);
 ok(JSON.stringify(await recs())===before,'real records untouched after the test run');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
