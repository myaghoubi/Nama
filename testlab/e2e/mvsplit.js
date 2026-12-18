// 1.99.0: انشعاب/تجمیع جزئیات داده بر اساس فیلدهای چندمقداری (چندانتخابی، کاربر چندتایی) و Lookup چندتایی؛
// و «اقدام درون‌برنامه‌ای» با انتخاب فرم از فهرست، شرط و مقداردهی با فهرست‌های کشویی (بدون تایپ).
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.xml':'application/xml'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true},{id:'u2',name:'مریم',username:'m',roles:['کارشناس'],active:true},{id:'u3',name:'رضا',username:'r',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,
     {id:'fp',title:'محصول',fields:[{id:'pn',label:'نام محصول',type:'text'},{id:'pp',label:'قیمت',type:'number'}]},
     {id:'fo',title:'درخواست',fields:[{id:'sv',label:'خدمات',type:'checkboxes',options:['نصب','آموزش','پشتیبانی']},{id:'pr',label:'محصولات',type:'lookup',subformId:'fp',multiple:true},{id:'rv',label:'داوران',type:'user',multiple:true}]},
     {id:'fc',title:'بررسی',fields:[{id:'k',label:'نتیجه',type:'text'}]}];
   const recs=Store.records;recs.fp=[{id:'p1',createdAt:1,data:{pn:'لپ‌تاپ',pp:500}},{id:'p2',createdAt:2,data:{pn:'چاپگر',pp:200}},{id:'p3',createdAt:3,data:{pn:'موس',pp:10}}];Store.records=recs;
   const P=(id,field)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},{id:'t0',type:'task',label:'ثبت',formId:'fo',roles:['کارشناس']},{id:'sp',type:'dsplit',field},
     {id:'x',type:'xor'},{id:'t1',type:'task',label:'انجام',formId:'fc',roles:['کارشناس']},{id:'t1b',type:'task',label:'انجام ویژه',formId:'fc',roles:['کارشناس']},{id:'m',type:'xor'},{id:'jn',type:'djoin',scope:'same',threshold:0},{id:'t2',type:'task',label:'جمع‌بندی',formId:'fc',roles:['کارشناس']},{id:'e',type:'end'}],
     edges:[{id:'1',from:'s',to:'t0'},{id:'2',from:'t0',to:'sp'},{id:'3',from:'sp',to:'x'},{id:'3a',from:'x',to:'t1b',label:field==='خدمات'?'خدمات = آموزش':field==='محصولات'?'قیمت > 100':'داوران = u2'},{id:'3b',from:'x',to:'t1',label:'پیش‌فرض'},
       {id:'4',from:'t1',to:'m'},{id:'4b',from:'t1b',to:'m'},{id:'4c',from:'m',to:'jn'},{id:'5',from:'jn',to:'t2'},{id:'6',from:'t2',to:'e'}]});
   DB.set('processes',[P('pc','خدمات'),P('pl','محصولات'),P('pu','داوران')]);});
 const run=(pid,data)=>pg.evaluate(([pid,data])=>{const c=startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1'));completeTask(c,c.tasks[0],userById('u1'),data);
   const kids=casesAll().filter(x=>x.parentId===c.id);return {id:c.id,st:casesAll().find(x=>x.id===c.id).status,kids:kids.map(k=>({id:k.id,v:k.vars,open:k.tasks.filter(t=>t.status==='open').map(t=>t.label),log:(k.history||k.log||[]).map(h=>h.text||h.t||h.msg||'').join(' | ')}))};},[pid,data]);
 const finish=id=>pg.evaluate(id=>{casesAll().filter(x=>x.parentId===id).forEach(k=>{const c=casesAll().find(x=>x.id===k.id);const t=c.tasks.find(t=>t.status==='open');if(t)completeTask(c,t,userById('u1'),{k:'ok'});});
   return JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id)));},id);
 // ---- ۱) چندانتخابی ----
 const lookupVal=await pg.evaluate(()=>recordsOf('fp').filter(r=>r.id!=='p3').map(r=>({...r.data,_rid:r.id})));
 let r=await run('pc',{sv:['نصب','آموزش','پشتیبانی']});
 ok(r.st==='split'&&r.kids.length===3&&r.kids.every(k=>Array.isArray(k.v['خدمات'])&&k.v['خدمات'].length===1),'چندانتخابی: به‌ازای هر گزینهٔ تیک‌خورده یک زیرپرونده با فقط همان یک مقدار');
 ok(r.kids.map(k=>k.v['خدمات'][0]).sort().join()==='آموزش,نصب,پشتیبانی'.split(',').sort().join(),'هر زیرپرونده مقدار متفاوتی دارد');
 const kA=r.kids.find(k=>k.v['خدمات'][0]==='آموزش'),kN=r.kids.find(k=>k.v['خدمات'][0]==='نصب');
 ok(kA.open.includes('انجام ویژه')&&kN.open.includes('انجام'),'شرط XOR «خدمات = آموزش» در هر زیرپرونده با همان یک مقدار سنجیده می‌شود');
 let P=await finish(r.id);
 ok(P.status==='open'&&JSON.stringify([...P.vars['خدمات']].sort())===JSON.stringify(['آموزش','نصب','پشتیبانی'].sort())&&P.tasks.some(t=>t.label==='جمع‌بندی'&&t.status==='open'),'تجمیع: مقدارها دوباره در همان فیلد چندانتخابی جمع شدند (بدون تکرار) و پرونده ادامه یافت');
 // ---- ۲) Lookup چندتایی ----
 r=await run('pl',{pr:lookupVal});
 ok(r.st==='split'&&r.kids.length===2&&r.kids.every(k=>k.v['محصولات'].length===1&&k.v['محصولات'][0]._rid),'Lookup چندتایی: به‌ازای هر رکورد انتخاب‌شده یک زیرپرونده که فقط به همان یک رکورد lookup دارد');
 const kL=r.kids.find(k=>k.v['محصولات'][0]._rid==='p1');
 ok(kL&&kL.v['نام محصول']==='لپ‌تاپ'&&kL.v['قیمت']===500,'فیلدهای رکورد Lookup در هر زیرپرونده متغیر مستقل‌اند (نام محصول، قیمت)');
 ok(kL.open.includes('انجام ویژه')&&r.kids.find(k=>k.v['محصولات'][0]._rid==='p2').open.includes('انجام ویژه')===true,'شرط روی فیلد رکورد Lookup (قیمت > 100) در هر زیرپرونده');
 P=await finish(r.id);
 ok(P.status==='open'&&P.vars['محصولات'].length===2&&P.vars['محصولات'].map(x=>x._rid).sort().join()==='p1,p2','تجمیع Lookup: رکوردها دوباره در همان Lookup چندتایی جمع شدند');
 // ---- ۳) کاربر چندتایی ----
 r=await run('pu',{rv:['u2','u3']});
 ok(r.kids.length===2&&r.kids.some(k=>k.v['داوران'][0]==='u2'&&k.open.includes('انجام ویژه'))&&r.kids.some(k=>k.v['داوران'][0]==='u3'&&k.open.includes('انجام')),'کاربر چندتایی: هر زیرپرونده یک کاربر');
 P=await finish(r.id);ok(P.vars['داوران'].slice().sort().join()==='u2,u3','تجمیع کاربران چندتایی');
 // ---- ۴) خطاها ----
 r=await run('pc',{sv:[]});ok(r.st==='error'&&r.kids.length===0,'چندانتخابیِ خالی ⇒ خطای روشن «خالی است»');
 // ---- ۵) طراح: فهرست فیلدهای قابل انشعاب و اعتبارسنجی ----
 const sf=await pg.evaluate(()=>splitFields(DB.get('processes',[])[0]).map(x=>x.label+':'+x.kind).sort().join());
 ok(sf==='خدمات:multi,داوران:multi,محصولات:lookup','طراح: چندانتخابی، کاربر چندتایی و Lookup چندتایی در فهرست «فیلد تفکیک» ('+sf+')');
 ok(await pg.evaluate(()=>!validateModel(DB.get('processes',[])[0]).errors.some(e=>/تفکیک|زیرفرم/.test(e))),'اعتبارسنجی مدل انشعاب روی فیلد چندمقداری خطا نمی‌دهد');
 // پنل ویژگی‌های دروازه در طراح (نمونهٔ «خرید چندقلمی» + فیلد چندانتخابی و Lookup چندتایی در فرم درخواست)
 await pg.evaluate(()=>{installSample();const fs=Store.forms;const f=fs.find(x=>x.id==='smp_i_req');f.fields.push({id:'q_sv',label:'خدمات',type:'checkboxes',options:['نصب','آموزش']},{id:'q_pr',label:'محصولات',type:'lookup',subformId:'fp',multiple:true});Store.forms=fs;
   const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_items');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_items';});
 await pg.waitForFunction(()=>window.__bpEd&&window.__bpEd.get('elementRegistry').filter(e=>e.type==='bpmn:ComplexGateway').length,null,{timeout:20000});
 await pg.evaluate(()=>{const bp=window.__bpEd,g=bp.get('elementRegistry').filter(e=>e.type==='bpmn:ComplexGateway'&&e.businessObject.get('fb:kind')==='split')[0];bp.get('selection').select(g);});await pg.waitForTimeout(300);
 await pg.evaluate(()=>{const s=[...document.querySelectorAll('.bp-props select')].find(x=>[...x.options].some(o=>/چندمقداری/.test(o.textContent)));s.value='خدمات';s.dispatchEvent(new Event('change'));});await pg.waitForTimeout(300);
 const gp=await pg.evaluate(()=>{const s=[...document.querySelectorAll('.bp-props select')].find(x=>[...x.options].some(o=>/چندمقداری/.test(o.textContent)));return s?{opts:[...s.options].map(o=>o.textContent),help:document.querySelector('.bp-props').innerText}:null;});
 ok(gp&&gp.opts.some(o=>/خدمات \(چندمقداری/.test(o))&&gp.opts.some(o=>/محصولات \(Lookup چندتایی/.test(o))&&/هر مقدارِ انتخاب‌شده/.test(gp.help),'پنل انشعاب: گزینه‌های چندمقداری/Lookup و توضیح متناسب');

 // ---- ۶) اقدام درون‌برنامه‌ای با انتخاب ----
 await pg.evaluate(()=>{const recs=Store.records;recs.fc=[{id:'c1',createdAt:1,data:{k:'باز'}},{id:'c2',createdAt:2,data:{k:'بسته'}}];Store.records=recs;
   const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process';});
 await pg.waitForTimeout(400);await pg.evaluate(()=>{location.hash='#/process/smp_leave';});
 await pg.waitForFunction(()=>window.__bpEd&&window.__bpEd.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask').length,null,{timeout:20000});await pg.waitForTimeout(400);
 // وظیفهٔ سرویس با کانکتور internal / عملیات upd
 await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry'),t=reg.filter(e=>e.type==='bpmn:UserTask')[0];
   const sv=bp.get('modeling').createShape({type:'bpmn:ServiceTask',width:170,height:100},{x:t.x+400,y:t.y+50},t.parent);
   bp.get('modeling').updateProperties(sv,{'fb:conn':JSON.stringify({c:'internal',op:'upd',in:{}})});bp.get('selection').select(sv);window.__sv=sv.id;});
 await pg.waitForSelector('.bp-props .conn-form',{timeout:10000});
 const fopts=await pg.$$eval('.bp-props .conn-form option',o=>o.map(x=>x.textContent));ok(fopts.includes('بررسی')&&fopts.includes('درخواست'),'فرم با فهرست کشویی انتخاب می‌شود');
 await pg.selectOption('.bp-props .conn-form','fc');await pg.waitForTimeout(300);
 // شرط: فیلد «نتیجه» = مقدار ثابت «باز»
 await pg.waitForSelector('.bp-props .conn-f-where .conn-fld');
 const flds=await pg.$$eval('.bp-props .conn-f-where .conn-fld option',o=>o.map(x=>x.value));ok(flds.includes('نتیجه')&&flds.includes('شناسهٔ رکورد'),'شرط: فیلدهای فرم انتخاب‌شده (و شناسهٔ رکورد) در فهرست');
 await pg.selectOption('.bp-props .conn-f-where .conn-fld','نتیجه');await pg.waitForTimeout(200);
 await pg.fill('.bp-props .conn-f-where .conn-const','باز');await pg.press('.bp-props .conn-f-where .conn-const','Tab');await pg.waitForTimeout(300);
 const rd=()=>pg.evaluate(()=>JSON.parse(window.__bpEd.get('elementRegistry').get(window.__sv).businessObject.get('fb:conn')).in);
 let IN=await rd();ok(IN.form==='fc'&&IN.where==='نتیجه = باز','شرط ساخته‌شده با انتخاب ذخیره شد: «'+IN.where+'»');
 // شرط دوم با متغیر پرونده
 await pg.click('.bp-props .conn-f-where .conn-addrow');await pg.waitForTimeout(150);
 await pg.selectOption('.bp-props .conn-f-where .conn-row >> nth=1 >> .conn-fld','شناسهٔ رکورد');
 await pg.selectOption('.bp-props .conn-f-where .conn-row >> nth=1 >> .conn-src','var');await pg.waitForTimeout(150);
 const vopts=await pg.$$eval('.bp-props .conn-f-where .conn-row >> nth=1 >> .conn-var option',o=>o.map(x=>x.value));
 ok(vopts.length>3&&vopts.includes('شمارهٔ پرونده'),'متغیرهای پرونده (فیلدهای فرم‌های مدل) برای انتخاب');
 await pg.selectOption('.bp-props .conn-f-where .conn-row >> nth=1 >> .conn-var','شمارهٔ پرونده');await pg.waitForTimeout(250);
 await pg.selectOption('.bp-props .conn-f-where .conn-comb','or');await pg.waitForTimeout(250);
 IN=await rd();ok(IN.where==='نتیجه = باز || شناسهٔ رکورد = {شمارهٔ پرونده}','دو شرط با «یا» و مقدار از متغیر پرونده: «'+IN.where+'»');
 // مقداردهی: نتیجه = فیلد همین رکورد / ثابت
 await pg.selectOption('.bp-props .conn-f-set .conn-key','نتیجه');await pg.waitForTimeout(150);
 await pg.fill('.bp-props .conn-f-set .conn-const','بررسی‌شده');await pg.press('.bp-props .conn-f-set .conn-const','Tab');await pg.waitForTimeout(300);
 IN=await rd();ok(IN.set==='نتیجه = بررسی‌شده','مقداردهی فیلد رکورد با انتخاب فیلد و مقدار ثابت');
 const kinds=await pg.$$eval('.bp-props .conn-f-set .conn-src option',o=>o.map(x=>x.value));ok(['const','var','rec','expr'].every(k=>kinds.includes(k)),'منبع مقدار: ثابت، متغیر پرونده، فیلد همین رکورد، عبارت');
 // بازسازی پنل (انتخاب دوباره) همان سطرها را نشان می‌دهد
 await pg.evaluate(()=>{const bp=window.__bpEd;bp.get('selection').select(null);bp.get('selection').select(bp.get('elementRegistry').get(window.__sv));});await pg.waitForTimeout(300);
 const back=await pg.evaluate(()=>({rows:document.querySelectorAll('.bp-props .conn-f-where .conn-row').length,v1:document.querySelector('.bp-props .conn-f-where .conn-row .conn-fld').value,form:document.querySelector('.bp-props .conn-form').value}));
 ok(back.rows===2&&back.v1==='نتیجه'&&back.form==='fc','باز کردن دوبارهٔ پنل: شرط ذخیره‌شده به سطرهای انتخابی برمی‌گردد');
 // اجرای واقعی همان تنظیم
 const res=await pg.evaluate(async()=>{const o=JSON.parse(window.__bpEd.get('elementRegistry').get(window.__sv).businessObject.get('fb:conn'));
   const out=await connRun({conn:o},{'شمارهٔ پرونده':'c2'},null,null);return {out,recs:recordsOf('fc').map(r=>r.id+':'+r.data.k).join()};});
 ok(res.recs==='c1:بررسی‌شده,c2:بررسی‌شده','اجرای همان اقدام: هر دو رکورد (باز، و شناسهٔ برابر متغیر) ویرایش شدند');
 // حالت متنی برای شرط پیچیده
 await pg.click('.bp-props .conn-f-where .conn-tomode >> text=ویرایش متنی');await pg.waitForSelector('.bp-props .conn-f-where .conn-raw');
 ok(await pg.inputValue('.bp-props .conn-f-where .conn-raw')==='نتیجه = باز || شناسهٔ رکورد = {شمارهٔ پرونده}','«ویرایش متنی» متن شرط را نشان می‌دهد');
 // درج متغیر در کادر متنی (عملیات «کاربر»)
 await pg.evaluate(()=>{const bp=window.__bpEd,sv=bp.get('elementRegistry').get(window.__sv);bp.get('modeling').updateProperties(sv,{'fb:conn':JSON.stringify({c:'internal',op:'user',in:{}})});bp.get('selection').select(null);bp.get('selection').select(sv);});
 await pg.waitForSelector('.bp-props .conn-f-find .conn-varpick');await pg.selectOption('.bp-props .conn-f-find .conn-varpick','شمارهٔ پرونده');await pg.waitForTimeout(250);
 IN=await rd();ok(IN.find==='{شمارهٔ پرونده}','«درج متغیر» {متغیر} را در کادر متنی می‌گذارد');
 await pg.screenshot({path:path.join(SHOTS,'mvsplit.png')});
 ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
 await b.close();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exit(1);});
