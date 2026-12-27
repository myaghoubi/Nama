// 1.132.0: کشیدن یک خانه یا ستون از زیرفرم/Lookup چندمقداری در اجرای آزمایشی فرایند، و همان نشانی‌ها («اقلام.ردیف ۲.قیمت») در موتور و ربات
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1500,height:1100}});await ctx.route(/googleapis|supabase\.co/,r=>r.abort());
 const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 // نمونهٔ مرخصی؛ به فرم نخست زیرفرم چندتایی، Lookup چندتایی و زیرفرم تکی افزوده می‌شود
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);all.find(y=>y.id==='smp_leave').status='draft';DB.set('processes',all);
  const F=Store.forms,rq=F.find(f=>f.id==='smp_f_req');
  F.push({id:'ln',title:'قلم',fields:[{id:'l1',label:'نام کالا',type:'text'},{id:'l2',label:'تعداد',type:'number'},{id:'l3',label:'قیمت',type:'money'},{id:'l4',label:'انبار',type:'subform',subformId:'ad'}]},{id:'ad',title:'نشانی',fields:[{id:'a1',label:'شهر',type:'text'},{id:'a2',label:'کد',type:'number'}]},{id:'pr',title:'همکار',fields:[{id:'p1',label:'نام همکار',type:'text'},{id:'p2',label:'داخلی',type:'number'}]});
  rq.fields.push({id:'x1',label:'اقلام',type:'subform',subformId:'ln',multiple:true,mode:'inline'},{id:'x2',label:'همکاران',type:'lookup',subformId:'pr',multiple:true},{id:'x3',label:'محل',type:'subform',subformId:'ad',mode:'inline'});rq.fields.forEach(f=>{f.required=false;});Store.forms=F;
  const R=Store.records;R.pr=[{id:'r1',createdAt:1,data:{p1:'سارا',p2:11}},{id:'r2',createdAt:2,data:{p1:'رضا',p2:22}}];Store.records=R;location.hash='#/process/smp_leave';});
 await pg.waitForSelector('.pdbg-open:not([disabled])',{timeout:15000});await pg.waitForTimeout(800);await pg.click('.pdbg-open');await pg.waitForSelector('.pdbg .pdbg-work');await pg.waitForTimeout(500);
 const DATA={x1:[{l1:'میز',l2:2,l3:300,l4:{a1:'تبریز',a2:5}},{l1:'صندلی',l2:7,l3:150}],x2:[{p1:'سارا',p2:11,_rid:'r1'},{p1:'رضا',p2:22,_rid:'r2'}],x3:{a1:'شیراز',a2:9}};
 await pg.evaluate(d=>{const D=PDBG,it=D.cur,rq=getForm('smp_f_req'),x={[rq.fields.find(f=>f.label==='تعداد روز').id]:3,...d};pdbgOp(D,{kind:'task',label:'انجام',cid:it.cid,tid:it.id},()=>{const c=pdbgCasesRaw(D).find(y=>y.id===it.cid);taskSubmit(c,c.tasks.find(t=>t.id===it.id),pdbgUser(),x);});},DATA);await pg.waitForTimeout(500);
 const vr=k=>pg.locator(`.pdbg-vars[data-scope=case] .pdbg-var:has(>.pdbg-vk:text-is("${k}"))`),cell=p=>pg.locator(`.pdbg-vars[data-scope=case] [data-path="${p}"]`),fld=l=>pg.locator(`.pdbg-work .field:has(.lbl:text-is("${l}"))`);
 const t=await vr('اقلام').innerText();ok(/ردیف ۱/.test(t)&&/نام کالا/.test(t)&&/صندلی/.test(t)&&!/\bl1\b/.test(t),'ردیف‌ها با برچسب فیلدها دیده می‌شوند، نه شناسه');ok(/نام همکار/.test(await vr('همکاران').innerText())&&!/_rid/.test(await vr('همکاران').innerText()),'Lookup چندتایی هم همین‌طور');
 await pg.click('.pdbg-it:has-text("بررسی منابع انسانی")');await pg.waitForTimeout(400);const num=fld('مانده مرخصی').locator('input'),pre=pg.locator('.pdbg-mid .bp-props input[placeholder^="مثلاً: شماره قرارداد"]');
 await cell('اقلام.ردیف ۲.تعداد').dragTo(num);await pg.waitForTimeout(150);ok(await num.inputValue()==='7','کشیدن یک فیلد از ردیف دوم روی فیلد فرم ⇒ فقط همان مقدار');
 await cell('همکاران.ردیف ۱.داخلی').dragTo(num);await pg.waitForTimeout(150);ok(await num.inputValue()==='11','کشیدن یک فیلد از Lookup چندمقداری');
 await cell('اقلام.ردیف ۱.انبار').locator('>.pdbg-jt>summary').click();await pg.waitForTimeout(150);await cell('اقلام.ردیف ۱.انبار.کد').dragTo(num);await pg.waitForTimeout(150);ok(await num.inputValue()==='5','زیرفرم تودرتو');
 await vr('محل.کد').dragTo(num);await pg.waitForTimeout(150);ok(await num.inputValue()==='9','ستون زیرفرم تک‌مقداری متغیر جداست');
 await cell('اقلام.ردیف ۲.تعداد').dragTo(pre);await pg.waitForTimeout(150);ok(await pre.inputValue()==='اقلام.ردیف ۲.تعداد','روی ویژگی‌ها: نشانی همان خانه '+await pre.inputValue());await pre.fill('');await pre.dispatchEvent('change');
 await vr('اقلام').locator('.pdbg-jall summary').click();await cell('اقلام.نام کالا').dragTo(pre);await pg.waitForTimeout(150);ok(await pre.inputValue()==='اقلام.نام کالا','ستون همهٔ ردیف‌ها');await pg.screenshot({path:SHOTS+'/pdbgsub.png'});await pre.fill('');await pre.dispatchEvent('change');
 ok(await vr('اقلام').locator('>.pdbg-vk').count()===1&&await vr('تعداد روز').count()===1,'متغیرهای ساده مانند قبل');await vr('تعداد روز').dragTo(num);await pg.waitForTimeout(150);ok(await num.inputValue()==='3','کشیدن متغیر ساده');
 // از جدول گام پیشین هم
 await pg.locator('.pdbg-step.now [data-path="اقلام.ردیف ۱.تعداد"]').dragTo(num);await pg.waitForTimeout(150);ok(await num.inputValue()==='2','کشیدن از دادهٔ گام پیشین');
 // ---- موتور
 const V=await pg.evaluate(()=>{const v=pdbgRead(PDBG,()=>caseScope(pdbgMain(PDBG))),C=s=>evalCond(parseCond(s),v);const W=JSON.stringify(v);
  return {g:['اقلام.ردیف ۲.قیمت','اقلام.ردیف 1.نام کالا','اقلام.نام کالا','اقلام.ردیف ۱.انبار.شهر','محل.شهر','محل','اقلام.ردیف ۹.تعداد','اقلام.نیست','اقلام.0.l1'].map(k=>scopeGet(v,k)),
   c:[C('اقلام.ردیف ۲.تعداد > 5'),C('اقلام.نام کالا شامل میز'),C('همکاران.نام همکار = رضا'),C('محل.شهر = شیراز'),C('اقلام.ردیف ۲.انبار.شهر خالی است'),C('اقلام.ردیف ۱.تعداد > 5')],
   k:calcRun('جمع = {اقلام.ردیف ۱.تعداد} * {اقلام.ردیف ۱.قیمت} + {محل.کد}\nکل = sum({اقلام.تعداد})\nمتن = {اقلام.ردیف ۲.نام کالا} به {محل.شهر}\nفهرست = {اقلام.نام کالا}\nتعداد ردیف = {اقلام}',v),s:svcTpl('/x?c={محل.شهر}&n={اقلام.ردیف ۱.تعداد}',v),same:W===JSON.stringify(v)};});
 ok(JSON.stringify(V.g)===JSON.stringify([150,'میز',['میز','صندلی'],'تبریز','شیراز',V.g[5],null,null,'میز'])&&typeof V.g[5]==='string','نشانی‌ها '+JSON.stringify(V.g));ok(V.c.join()==='true,true,true,true,true,false','شرط‌ها '+V.c);
 ok(V.k['جمع']===609&&V.k['کل']===9&&V.k['متن']==='صندلی به شیراز'&&V.k['فهرست']==='میز، صندلی'&&V.k['تعداد ردیف']===2&&V.s==='/x?c=شیراز&n=2','محاسبه و سرویس '+JSON.stringify(V.k)+V.s);
 // اعتبارسنجی مدل، پاک شدن ستون‌ها و خلاصهٔ پرونده
 const X=await pg.evaluate(()=>{const m={nodes:[{formId:'smp_f_req'}]};const f=getForm('smp_f_req'),o=varsPut({},f,{x3:{a1:'یزد',a2:1}});const a=Object.keys(o).join('|');varsPut(o,f,{x3:{a1:'قم'}});const b1=JSON.stringify(o);varsPut(o,f,{},true);
  return [['اقلام.ردیف ۳.قیمت','اقلام.قیمت','اقلام.ردیف ۱','محل.شهر','اقلام.ردیف ۱.انبار.کد','اقلام.نیست','نیست.قیمت'].map(v=>+varKnown(m,[],v)).join(''),a,b1.includes('محل.کد'),Object.keys(o).length,varIsCol({'محل':'x','محل.شهر':'y'},'محل.شهر'),varIsCol({'محل.شهر':'y'},'محل.شهر')];});
 ok(X[0]==='1111100'&&X[1]==='محل|محل.شهر|محل.کد'&&X[2]===false&&X[3]===0&&X[4]===true&&X[5]===false,'مدل نشانی درست را می‌شناسد؛ ستون‌های قدیمی پاک می‌شوند '+JSON.stringify(X));
 // ادامهٔ واقعی فرایند با شرط ردیفی: شرط ثبت
 await pre.fill('اقلام.ردیف ۲.تعداد = 7');await pre.dispatchEvent('change');await pg.waitForTimeout(1300);const warn=await pg.evaluate(()=>{const p=DB.get('processes',[]).find(x=>x.id==='smp_leave');return (p.draft||p).nodes.find(x=>x.id==='Task_HR').pre;});ok(warn==='اقلام.ردیف ۲.تعداد = 7','نشانی در مدل ذخیره می‌شود');
 // ---- موتور ربات
 const forms=await pg.evaluate(()=>Store.forms.filter(f=>['smp_f_req','ln','ad','pr'].includes(f.id))),BOT=require(path.join(SRC,'bot/nama-bot.js')),T=new BOT.Tenant({sb:{},dataDir:fs.mkdtempSync(path.join(require('os').tmpdir(),'ps-')),cacheSec:1e6},{name:'x'});T.forms=new Map(forms.map(f=>[f.id,f]));
 const E=T.engine([],{dirty:new Set()}),bv=E.varsPut({},forms.find(f=>f.id==='smp_f_req'),DATA);ok(E.evalCond(E.parseCond('اقلام.ردیف ۲.تعداد > 5 && محل.شهر = شیراز'),bv)&&!E.evalCond(E.parseCond('اقلام.ردیف ۱.تعداد > 5'),bv),'همان نشانی‌ها در ربات سرور');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2));await b.close();process.exit(process.exitCode||0);})().catch(e=>{console.error('FAIL',e);process.exit(1);});
