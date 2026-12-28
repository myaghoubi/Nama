// 1.179.0: ذخیرهٔ جدای هر فرم و بایگانی دادهٔ قدیمی، با همگام‌سازی دو دستگاه
const two=require('../support/twodev.js');
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c||x==null?'':' '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,1200)));if(!c)process.exitCode=1;};
(async()=>{
 const W=await two({}),A=await W.dev('ali'),B=await W.dev('sara');const sy=p=>p.evaluate(async()=>{for(let i=0;i<3;i++)await sbSync({why:'push'}).catch(()=>{});});
 const old=Date.now()-800*864e5;
 await A.evaluate(old=>{Store.forms=[...Store.forms,{id:'ord',title:'سفارش',createdAt:1,fields:[{id:'n',type:'text',label:'نام'},{id:'c',type:'lookup',label:'مشتری',subformId:'cus'}]},{id:'cus',title:'مشتری',createdAt:1,fields:[{id:'n',type:'text',label:'نام'}]},{id:'cod',title:'کدها',createdAt:1,fields:[{id:'k',type:'text',label:'کد',uniq:true}]}];
  const R=Store.records;R.ord=[0,1,2,3].map(i=>({id:'order0'+i,createdAt:i===3?Date.now():old+i,data:{n:'سفارش '+i,c:i===3?[{_rid:'custom1',n:'x'}]:[{_rid:'custom2',n:'y'}]}}));R.cus=[1,2,3].map(i=>({id:'custom'+i,createdAt:old,data:{n:'مشتری '+i}}));R.cod=[{id:'codes1',createdAt:old,data:{k:'A'}}];Store.records=R;
  const c=(i,o)=>({id:'caseid'+i,no:i,processId:'px',processName:'خرید',status:'completed',startedAt:old,finishedAt:old+1,startedBy:{id:'u1',name:'علی'},vars:{},history:[],arrived:{},visited:{},timers:[],pend:[],tasks:[],nodes:[],...o});
  DB.set('cases',[c(1),c(2),c(3,{parentId:'caseid4'}),c(4,{status:'open',finishedAt:0}),c(5),...Array.from({length:50},(_,i)=>c(100+i,{finishedAt:Date.now()}))]);},old);
 await sy(A);await sy(B);
 let r=await A.evaluate(async()=>{const P=arcPlan({months:12,cases:true,forms:['ord','cus','cod']});return {k:P.map(x=>x.k).sort(),n:await arcRun(P),ord:recordsOf('ord').map(r=>r.id),cus:recordsOf('cus').map(r=>r.id),cod:recordsOf('cod').length,cs:casesAll().filter(c=>c.no<10).map(c=>c.no),d:sbDiff(sbLocal(),sbCfg().base,sbActive()).length};});
 ok(r.k.join()==='cases/caseid1,cases/caseid2,cases/caseid5,records/cus/custom2,records/cus/custom3,records/ord/order00,records/ord/order01,records/ord/order02'&&r.n===8,'فقط قدیمی‌های بی‌ارجاع؛ مشتری در کار، فرم یکتا و پروندهٔ وابسته به پروندهٔ باز می‌مانند',r);
 ok(r.ord.join()==='order03'&&r.cus.join()==='custom1'&&r.cod===1&&r.cs.join()==='3,4','از دادهٔ جاری بیرون رفت');ok(r.d===0,'هیچ حذفی برای سرور ساخته نشد',r.d);
 await sy(A);await sy(B);ok(await B.evaluate(()=>recordsOf('ord').length===4&&casesAll().length===55),'دستگاه دیگر و سرور دست نخورد');
 // حتی اگر مبنای قدیمی برگردد حذف ساخته نمی‌شود
 ok(await A.evaluate(()=>{const b={...sbCfg().base};Object.entries(arcIdx()).forEach(([k,x])=>{b[k]=x.h;});return sbDiff(sbLocal(),b,sbActive()).length===0;}),'مبنای کهنهٔ زبانهٔ دیگر حذف نمی‌سازد');
 // دریافت کامل، بایگانی را برنمی‌گرداند؛ ویرایش همکار برمی‌گرداند
 await A.evaluate(async()=>{sbSet({repull:true});await sbSync({why:'push'});});ok(await A.evaluate(()=>recordsOf('ord').length===1&&Object.keys(arcIdx()).length===8),'دریافت کامل بایگانی را پر نمی‌کند');
 await B.evaluate(()=>{const a=recordsOf('ord');a.find(x=>x.id==='order01').data.n='ویرایش سارا';a.find(x=>x.id==='order01').updatedAt=Date.now();setRecords('ord',a.filter(x=>x.id!=='order02'));sbBulkOk&&0;});await sy(B);await sy(A);
 r=await A.evaluate(()=>[recordsOf('ord').map(x=>x.data.n),Object.keys(arcIdx()).length]);ok(r[0].includes('ویرایش سارا')&&r[0].length===2&&r[1]===6,'ویرایش همکار آن را به دادهٔ جاری برگرداند و حذف همکار از بایگانی هم برداشت',r);
 // نما
 await A.evaluate(()=>{location.hash='#/records/ord';});await A.waitForSelector('.arc-note');await A.evaluate(()=>{location.hash='#/case/caseid1';});await A.waitForSelector('.arc-open');await A.click('.arc-open');ok(await A.waitForFunction(()=>casesAll().some(c=>c.id==='caseid1')&&!arcOf('cases/caseid1')&&!document.querySelector('.arc-open'),null,{timeout:6000}).then(()=>true,()=>false),'پیوند پروندهٔ بایگانی‌شده آن را برمی‌گرداند');
 ok(await A.evaluate(()=>!arcPlan({months:12,cases:true,forms:[]}).some(x=>x.k==='cases/caseid1')),'موردِ برگشته تا ۳۰ روز دوباره بایگانی نمی‌شود');
 await A.evaluate(()=>{location.hash='#/archive';});await A.waitForSelector('.arc-row');ok(await A.locator('.arc-f[value=cod]').isDisabled()&&await A.locator('.arc-row').count()===5,'صفحهٔ بایگانی');if(process.env.SHOT){await A.evaluate(()=>document.querySelector('details').open=true);await A.screenshot({path:process.env.SHOT+'/arc.png'});}
 ok(await A.evaluate(()=>delPlan('forms',['ord']).block.some(x=>/بایگانی/.test(x))),'حذف فرم دارای بایگانی بسته است');
 // پشتیبان کامل است
 r=await A.evaluate(async()=>{const o=await arcMerge(backupData(false)),t=await bakTake('manual');return [o.data.records.ord.length,o.data.records.cus.length,o.data.cases.length,Object.keys(await bakMap(t.s)).filter(k=>/^cases/.test(k)).length];});ok(r.join()==='3,3,55,55','پشتیبان بایگانی را هم دارد',r);
 // ذخیرهٔ جدا و بارگذاری دوباره
 r=await A.evaluate(async()=>{const a=recordsOf('cus');a[0].data.n='نو';setRecords('cus',a);await kvFlush();const ks=await kvTx('readonly',s=>s.getAllKeys());return {ks:ks.filter(k=>/records/.test(k)),v:JSON.parse(await kvTx('readonly',s=>s.get('fb.records/cus')))[0].data.n};});ok(!r.ks.includes('fb.records')&&r.ks.includes('fb.records/cus')&&r.v==='نو','هر فرم کلید جدا دارد',r);
 const before=await A.evaluate(async()=>{const o={};[...recMap()].sort().forEach(([k,v])=>{if(!/^__/.test(k))o[k]=v;});await kvFlush();return JSON.stringify(o);});await A.reload();await A.waitForFunction(()=>KV_READY);ok(await A.evaluate(()=>{const o={};[...recMap()].sort().forEach(([k,v])=>{if(!/^__/.test(k))o[k]=v;});return JSON.stringify(o);})===before,'پس از بارگذاری دوباره یکسان است');
 // کلید یکپارچهٔ نسخهٔ پیشین شکسته می‌شود و مقدم است
 await A.evaluate(async()=>{await kvFlush();const R=JSON.parse(lsRaw('fb.records'));R.cus[0].data.n='قدیمی';delete R.cod;await kvTx('readwrite',s=>s.put(JSON.stringify(R),'fb.records'));window.onpagehide=null;});await A.reload();await A.waitForFunction(()=>KV_READY);
 r=await A.evaluate(async()=>{const ks=await kvTx('readonly',s=>s.getAllKeys());return [recordsOf('cus')[0].data.n,recordsOf('cod').length,ks.includes('fb.records'),ks.includes('fb.records/cod')];});ok(r.join()==='قدیمی,0,false,false','مهاجرت از نسخهٔ پیشین',r);
 // زبانهٔ دیگر
 const A2=await A.context().newPage();await A2.goto(A.url().split('#')[0]);await A2.waitForFunction(()=>KV_READY);await A2.evaluate(async()=>{const a=recordsOf('cus');a[0].data.n='زبانه';setRecords('cus',a);await kvFlush();});ok(await A.waitForFunction(()=>recordsOf('cus')[0].data.n==='زبانه',null,{timeout:4000}).then(()=>true,()=>false),'زبانهٔ دیگر تغییر را می‌گیرد');await A2.close();
 // تغییر سرور ⇒ همه برمی‌گردند
 r=await A.evaluate(async()=>{const m={...arcIdx()};Object.values(m).forEach(x=>{x.s='جای دیگر';});DB.set('arc',m);const n=Object.keys(m).length;await arcTick();return [n,Object.keys(arcIdx()).length,recordsOf('ord').length];});ok(r[0]===5&&r[1]===0&&r[2]===3,'با عوض شدن سرور، بایگانی به دادهٔ جاری برمی‌گردد',r);
 ok(!W.errs.length,'بدون خطای صفحه',W.errs);await W.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
