// ادغام تغییرهای هم‌زمان، تعارض یک فیلد، تاریخچه و بازگرداندن رکورد (1.138.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOT=process.env.SHOT||'';
const DB=new Map();let tick=0,hook=null;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
// jsonb کلیدها را جابه‌جا می‌کند
const jb=v=>Array.isArray(v)?v.map(jb):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort((a,b)=>a.length-b.length||(a<b?-1:1)).map(k=>[k,jb(v[k])])):v;
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),off=+u.searchParams.get('offset')||0;
      const rows=[...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>a.updated_at<b.updated_at?-1:1).slice(off,off+1000);r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',async()=>{if(hook){const f=hook;hook=null;await f();}JSON.parse(body).forEach(x=>DB.set(x.coll+'/'+x.id,{...x,data:jb(x.data),updated_at:new Date(Date.now()+(tick++%900)/1000).toISOString()}));r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`,b=await chromium.launch(),errs=[];
 const dev=async name=>{const pg=await(await b.newContext({viewport:{width:420,height:860},serviceWorkers:'block'})).newPage();pg.on('pageerror',e=>errs.push(name+': '+e));
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(u=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},base);
   await pg.waitForTimeout(400);await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(300);await pg.evaluate(()=>{const o=sbSync;sbSync=(x={})=>x.why==='t'?o(x):Promise.resolve({});});return pg;};
 const sync=pg=>pg.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync({why:'t'}).then(x=>x,e=>({err:e.message}));});
 const A=await dev('A'),B=await dev('B');
 const rec=(pg,id='r1')=>pg.evaluate(id=>recordsOf('f1').find(r=>r.id===id),id);
 const edit=(pg,d,id='r1')=>pg.evaluate(([d,id])=>{const f=getForm('f1'),a=recordsOf('f1'),i=a.findIndex(r=>r.id===id);a[i]=recEdited(f,a[i],calcApply(f,{...a[i].data,...d}));setRecords('f1',a);},[d,id]);
 await sync(A);await A.evaluate(()=>{Store.forms=[...Store.forms,{id:'sub',title:'قلم',fields:[{id:'n',type:'text',label:'نام'}]},{id:'f1',title:'سفارش',fields:[{id:'c',type:'text',label:'مشتری'},{id:'t',type:'text',label:'تلفن'},{id:'q',type:'number',label:'تعداد'},{id:'p',type:'number',label:'بها'},{id:'s',type:'number',label:'جمع',calc:'{تعداد}*{بها}'},{id:'g',type:'checkboxes',label:'برچسب',options:['الف','ب','پ','ت']},{id:'l',type:'subform',subformId:'sub',multiple:true,label:'اقلام'}]}];
   const mk=id=>({id,createdAt:Date.now(),data:{c:'علی',t:'۱۲۳',q:2,p:10,s:20,g:['الف','ب'],l:[{n:'یک'},{n:'دو'}]}});setRecords('f1',['r1','r2','r3','r4','r5'].map(mk));});
 await sync(A);await sync(B);ok((await rec(B)).data.c==='علی','both devices share the record');
 // ۱) فیلدهای متفاوت
 await edit(A,{t:'۴۵۶',q:3,g:['الف','ب','پ'],l:[{n:'یک'},{n:'دوِ تازه'}]});await edit(B,{p:20,g:['ب'],l:[{n:'یک'},{n:'دو'},{n:'سه'}]});await sync(A);let r=await sync(B);await sync(A);
 let a=await rec(A),x=await rec(B);console.log(JSON.stringify(x.data),JSON.stringify(r));
 ok(r.merged===1&&r.kept===0&&r.cf===0,'merge counted, no conflict');
 ok(x.data.t==='۴۵۶'&&x.data.q===3&&x.data.p===20,'different fields from both devices kept');ok(x.data.s===60,'calculated field recomputed after merge');
 ok(JSON.stringify(x.data.g)==='["ب","پ"]','multi choice merged item by item');ok(JSON.stringify(x.data.l.map(z=>z.n))===JSON.stringify(['یک','دوِ تازه','سه']),'sub-form rows merged');
 ok(await A.evaluate(v=>sbCanon(recordsOf('f1').find(r=>r.id==='r1'))===v,await B.evaluate(()=>sbCanon(recordsOf('f1').find(r=>r.id==='r1')))),'both devices converge');ok(x.hist.length===2,'both edits in the history');
 r=await sync(B);ok(r.pushed===0&&r.pulled===0,'stable after merge');
 // ۲) یک فیلد مشترک
 await edit(A,{c:'رضا',t:'۷'},'r2');await edit(B,{c:'مریم',q:9},'r2');await sync(A);r=await sync(B);await sync(A);x=await rec(B,'r2');a=await rec(A,'r2');
 ok(r.cf===1&&x.data.c==='رضا'&&x.data.t==='۷'&&x.data.q===9&&Object.keys(x.cf).join()==='c'&&x.cf.c.alts.length===2,'same field: server value stays and both values are kept for choice');ok(a.cf&&a.cf.c,'the other device sees the open choice');
 await B.evaluate(()=>{location.hash='#/records/f1';});await B.waitForSelector('.cf-chip');ok(/1|۱/.test(await B.locator('.cf-chip').innerText()),'chip shows the number of choices');
 await B.click('.cf-chip');await B.waitForSelector('.cf-card');if(SHOT)await B.screenshot({path:SHOT+'/cf.png'});ok(await B.locator('.cf-o').count()===2,'dialog asks only for the shared field');
 await B.locator('.cf-o',{hasText:'مریم'}).click();await B.click('.cf-ok');await B.waitForTimeout(300);x=await rec(B,'r2');ok(x.data.c==='مریم'&&!x.cf&&await B.locator('.cf-chip').count()===0,'chosen value saved and the choice closed');
 await sync(B);await sync(A);a=await rec(A,'r2');ok(a.data.c==='مریم'&&!a.cf,'choice reaches the other device');
 // انتخاب همان مقدار فعلی و ویرایش هم‌زمان دیگر: تعارض برنمی‌گردد
 await edit(A,{c:'یک'},'r5');await edit(B,{c:'دو'},'r5');await sync(A);await sync(B);await sync(A);
 await A.evaluate(()=>cfResolve(getForm('f1'),'r5',[{k:'c',v:'یک'}]));await edit(B,{t:'۹'},'r5');await sync(A);await sync(B);await sync(A);a=await rec(A,'r5');x=await rec(B,'r5');ok(!a.cf&&!x.cf&&a.data.c==='یک'&&x.data.t==='۹','resolved choice does not come back');
 // ۳) بازنویسی در لحظهٔ ارسال
 await edit(A,{c:'الف۱'},'r3');await edit(B,{t:'ب۱'},'r3');hook=async()=>{await sync(B);};r=await sync(A);x=DB.get('records/f1/r3').data.rec;ok(x.data.t!=='ب۱','race: A overwrote B on the server');
 r=await sync(B);await sync(A);a=await rec(A,'r3');x=await rec(B,'r3');ok(a.data.c==='الف۱'&&a.data.t==='ب۱'&&x.data.c==='الف۱'&&x.data.t==='ب۱','overwritten change is merged back');
 // ۴) تغییر ربات بدون تاریخچه
 {const k='records/f1/r4',o=DB.get(k),n=JSON.parse(JSON.stringify(o));n.data.rec.data.t='ربات';n.updated_at=new Date().toISOString();DB.set(k,n);}
 await edit(B,{c:'محلی'},'r4');await sync(B);x=await rec(B,'r4');ok(x.data.t==='ربات'&&x.data.c==='محلی','server change without history is merged too');
 // ۵) فرم باز و تغییر هم‌زمان
 await A.evaluate(()=>{location.hash='#/fill/f1/r1';});await A.waitForSelector('.form-fields');await A.waitForTimeout(200);await edit(B,{t:'از ب',c:'نام ب'});await sync(B);await sync(A);
 const inp=(l)=>A.locator('.field',{hasText:l}).first().locator('input').first();await inp('مشتری').fill('نام الف');await inp('تعداد').fill('7');await A.locator('.btn.primary:visible',{hasText:'ذخیرهٔ تغییرات'}).last().click();
 await A.waitForSelector('dialog[open] .cf-pick');if(SHOT)await A.screenshot({path:SHOT+'/save.png'});ok(await A.locator('dialog[open] .cf-f').count()===1,'open form: asked only for the shared field');
 await A.click('.cf-save');await A.waitForTimeout(400);a=await rec(A);ok(a.data.c==='نام الف'&&a.data.t==='از ب'&&a.data.q===7&&a.data.s===140,'open form saved with the other change kept');
 await A.evaluate(()=>{location.hash='#/fill/f1/r4';});await A.waitForTimeout(500);await A.evaluate(()=>setRecords('f1',recordsOf('f1').filter(r=>r.id!=='r4')));const n0=await A.evaluate(()=>recordsOf('f1').length);
 A.once('dialog',d=>d.accept());await A.locator('.btn.primary:visible',{hasText:'ذخیرهٔ تغییرات'}).last().click();await A.waitForTimeout(400);ok(await A.evaluate(()=>recordsOf('f1').length)===n0+1&&!!(await rec(A,'r4')),'record deleted meanwhile is rebuilt only after confirm');
 // ۶) تاریخچه و بازگرداندن
 await A.evaluate(()=>{location.hash='#/fill/f1/r1';});await A.waitForTimeout(500);await A.locator('.btn:visible',{hasText:'تاریخچه'}).last().click();await A.waitForSelector('dialog[open] .rh-list');if(SHOT)await A.screenshot({path:SHOT+'/hist.png'});
 await A.locator('dialog[open] .rh-one').first().click();await A.waitForSelector('.rh-rest');if(SHOT)await A.screenshot({path:SHOT+'/rest.png'});await A.click('.rh-do');await A.waitForTimeout(400);a=await rec(A);
 ok(a.data.c==='نام ب'&&a.data.q===3&&a.data.t==='از ب'&&a.hist.at(-1).src==='restore','undo of one change');
 const h=a.hist[0].id;const back=await A.evaluate(id=>recAt(getForm('f1'),recordsOf('f1').find(r=>r.id==='r1'),id,'before').data,h);
 ok(back.c==='علی'&&back.t==='۱۲۳'&&back.q===2&&back.p===10&&back.s===20&&back.l.length===2&&back.g.length===2,'go back to the first state');
 // ۷) کوتاه شدن تاریخچه، گذرواژه، محدودیت فیلد
 const T=await A.evaluate(()=>{let r={id:'z',data:{c:''}},f=getForm('f1');for(let i=0;i<70;i++)r=recEdited(f,r,{c:'م'.repeat(3000)+i});const pf={id:'pf',fields:[{id:'w',type:'password',label:'رمز'}]},p=recEdited(pf,{id:'y',data:{w:'secret1'}},{w:'secret2'});
   return {n:r.hist.length,tr:r.hist[0].tr,size:JSON.stringify(r.hist).length,last:!!r.hist.at(-1).o,pw:JSON.stringify(p.hist)};});
 ok(T.n<=50&&T.tr===1&&T.size<90000&&T.last,'history is bounded ('+T.size+')');ok(!/secret/.test(T.pw),'password values never enter the history');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})();
