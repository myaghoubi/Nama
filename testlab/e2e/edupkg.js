// بسته‌های آموزشی (1.61.0): سه سیستم اطلاعاتی مقدماتی/متوسط/پیشرفته + بستهٔ مقدماتی + بازچینش راهنمای فرایندها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${port}/`);await pg.evaluate(()=>DB.set('auth',{on:false}));await pg.reload();await pg.waitForTimeout(500);

 // ۱) ثبت سه سیستم آموزشی
 const sys=await pg.evaluate(()=>['edu_basic','edu_mid','edu_adv'].map(id=>{const s=INFO_SYSTEMS.find(x=>x.id===id);return s?{ready:!!s.ready,edu:s.edu}:null;}));
 ok(sys.every(Boolean)&&sys[0].ready===true&&sys[1].ready===true&&sys[2].ready===true&&sys[0].edu==='basic','three edu systems registered and ready (basic/mid/adv)');

 // ۲) بستهٔ مقدماتی ۸ درس را با فرم/نقش می‌سازد
 const pk=await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='edu_basic');await loadScript(sy.pkg,sy.glob);const p=window[sy.glob]();return {procs:p.processes.length,allHave:p.processes.every(x=>x.process&&x.process.id&&Array.isArray(x.forms)),roles:p.roles.length,ids:p.processes.map(x=>x.process.id)};});
 ok(pk.procs===8&&pk.allHave,'edu-basic package returns 8 lesson processes, each with forms');
 ok(pk.ids.includes('wk_basic')&&pk.ids.includes('smp_items')&&pk.roles>0,'edu-basic includes wk_* and smp_items plus roles');

 // ۳) نصب مقدماتی: فرایندها نصب، برچسب sys و ثبت در sysmap
 const inst=await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='edu_basic');const r=await installSystem(sy);
   const ps=DB.get('processes',[]);return {rp:r.processes,tagged:ps.filter(p=>p.sys==='edu_basic').length,mapN:((sysMap().edu_basic||{}).processes||[]).length,hasBasic:ps.some(p=>p.id==='wk_basic'&&p.sys==='edu_basic')};});
 ok(inst.rp>=7&&inst.tagged>=8&&inst.mapN===8&&inst.hasBasic,'installing edu_basic installs and sys-tags the 8 lessons');

 // ۴) نصب دوباره چیزی را دوبار نمی‌سازد
 const again=await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='edu_basic');const r=await installSystem(sy);return r.processes;});
 ok(again===0,'re-installing edu_basic adds nothing (idempotent)');

 // ۵) نصب بستهٔ متوسط: ۱۴ فرایند (۱۲ درس + استعلام + گیرندهٔ سیگنال)، همه بی‌خطای اعتبارسنجی
 const mid=await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='edu_mid');const r=await installSystem(sy);
   const ps=DB.get('processes',[]).filter(p=>p.sys==='edu_mid');const bad=ps.filter(p=>validateModel(p).errors.length).map(p=>p.id);
   return {rp:r.processes,count:ps.length,bad};});
 ok(mid.count>=14&&mid.bad.length===0,'edu_mid installs ~14 processes, all pass validateModel'+(mid.bad.length?': '+mid.bad.join(','):''));

 // ۶) راهنمای فرایندها: سه بسته + درس‌های مقدماتی (۸) و متوسط (۱۲)
 await pg.evaluate(()=>location.hash='#/wiki');await pg.waitForTimeout(500);
 const wiki=await pg.evaluate(()=>{const t=document.body.innerText;return {basic:/بستهٔ مقدماتی/.test(t),mid:/بستهٔ متوسط/.test(t),adv:/بستهٔ پیشرفته/.test(t),lessons:document.querySelectorAll('.wiki-lesson').length,midLesson:/وظیفهٔ خودکار و مسیر شرطی/.test(t)};});
 ok(wiki.basic&&wiki.mid&&wiki.adv&&wiki.lessons===26&&wiki.midLesson,"wiki groups 3 packages and lists basic (8) + mid (12) + adv (6) lessons");

 // ۷) بستهٔ پیشرفته: نصب، HTTP معتبر، نودهای نیازمند اعتبارنامه (قالب)، و فرایند استاد فقط خطای اعتبارنامه دارد (بدون خطای ساختاری)
 const adv=await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='edu_adv');const r=await installSystem(sy);
   const ps=DB.get('processes',[]).filter(p=>p.sys==='edu_adv');
   const httpErr=validateModel(ps.find(p=>p.id==='eda_http')).errors.length;
   const needCred=['eda_notify','eda_email','eda_moodle','eda_ai_doc'].every(id=>validateModel(ps.find(p=>p.id===id)).errors.some(e=>/اعتبارنامه/.test(e)));
   const tNonCred=validateModel(ps.find(p=>p.id==='eda_moodle_teacher')).errors.filter(e=>!/اعتبارنامه/.test(e));
   const aiNonCred=validateModel(ps.find(p=>p.id==='eda_ai_doc')).errors.filter(e=>!/اعتبارنامه/.test(e));
   return {rp:r.processes,count:ps.length,httpErr,needCred,tNonCred,aiNonCred};});
 ok(adv.count===6&&adv.httpErr===0&&adv.needCred&&adv.tNonCred.length===0&&adv.aiNonCred.length===0,'edu_adv installs 6 processes; HTTP valid; connector+ai nodes flag only missing credential; teacher/ai processes have no structural error'+(adv.tNonCred&&adv.tNonCred.length?': '+adv.tNonCred.join(' ; '):'')+(adv.aiNonCred&&adv.aiNonCred.length?' | ai: '+adv.aiNonCred.join(' ; '):''));
 const rows=await pg.evaluate(async()=>{const form=Store.forms.find(f=>f.title==='دانشجویان درس');
   const n={label:'ثبت',conn:{c:'internal',op:'rows',in:{from:'لیست',form:'دانشجویان درس',map:'نام = fullname\nایمیل = email\nشناسه = id'}}};
   const res=await connRun(n,{'لیست':[{fullname:'علی',email:'a@x',id:11},{fullname:'رضا',email:'r@x',id:12}]},{id:'t',vars:{},history:[]});
   const recs=Store.records[form.id]||[];return {n:res['تعداد ثبت‌شده'],recN:recs.length,name0:recs[0]&&recs[0].data[form.fields[0].id]};});
 ok(rows.n===2&&rows.recN===2&&rows.name0==='علی','in-app action «ثبت در فرم» creates one record per array element (Moodle→form)');

 // ۸) مدل Moodle در طراح باز می‌شود (نود کانکتور svc)
 await pg.evaluate(()=>location.hash='#/process/eda_moodle');await pg.waitForTimeout(1500);
 const dz=await pg.evaluate(()=>({shapes:document.querySelectorAll('.djs-element').length}));
 ok(dz.shapes>=6,'Moodle connector process opens in the designer');

 // ۶) صفحهٔ بسته‌بندی سامانه‌ها سه بسته را نشان می‌دهد (مقدماتی نصب، متوسط/پیشرفته «به‌زودی»)
 await pg.evaluate(()=>location.hash='#/packages');await pg.waitForTimeout(1500);
 const pkg=await pg.evaluate(()=>{const t=document.body.innerText;return {basic:/مقدماتی/.test(t),mid:/متوسط/.test(t),adv:/پیشرفته/.test(t),soon:/به‌زودی/.test(t)};});
 ok(pkg.basic&&pkg.mid&&pkg.adv&&pkg.soon,'packages page shows the three edu systems with a coming-soon marker');

 await pg.screenshot({path:path.join(SHOTS,'edupkg.png')}).catch(()=>{});
 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})();
