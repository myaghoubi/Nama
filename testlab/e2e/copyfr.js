// 1.106.0: رونوشت از فرم (فهرست فرم‌ها، جدول Tabulator، سربرگ فرم‌ساز) و از گزارش (کارت گزارش و سربرگ طراح) — مانند کارت‌ها و فیلترها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(900);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{
   DB.set('forms',[{id:'cf',title:'درخواست خرید',description:'توضیح',pub:'abc123',pubOn:true,fields:[{id:'a',label:'کالا',type:'text'},{id:'m',label:'مبلغ',type:'money',unit:'t'}],layout:[{t:'f',id:'a'},{t:'f',id:'m'}],createdAt:1}]);
   DB.set('records',{cf:[{id:'r1',data:{a:'میز',m:5},createdAt:2}]});
   DB.set('filters',[{id:'pf1',name:'پارامتر',src:{type:'report',id:'rp'},items:[{key:'t0.a',label:'کالا',ctl:'text'}]}]);
   DB.set('reports',[{id:'rp',title:'گزارش خرید',base:'cf',joins:[],filters:[],dims:[],cols:[],measures:[{agg:'count'}],chart:'table',pfilter:'pf1',pub:'zzz',sched:{on:true}}]);
 });
 // فهرست فرم‌ها (کارت یا جدول)
 await go('#/forms');
 const btn=pg.locator('#app .form-copy').first();ok(await btn.count()>0,'forms list shows a «رونوشت» button');
 await btn.click();await pg.waitForTimeout(700);
 const st=await pg.evaluate(()=>{const fs=DB.get('forms',[]),c=fs.find(f=>f.id!=='cf');return {n:fs.length,c,recs:c?recordsOf(c.id).length:-1};});
 ok(st.n===2&&st.c&&st.c.title==='درخواست خرید (رونوشت)','copy created with «(رونوشت)» title');
 ok(st.c&&st.c.fields.length===2&&st.c.fields[1].type==='money'&&st.c.layout.length===2&&st.c.description==='توضیح','fields, layout and description copied');
 ok(st.c&&!st.c.pubOn&&st.c.pub!=='abc123'&&st.recs===0,'public link/publishing and records are not copied');
 ok(/درخواست خرید \(رونوشت\)/.test(await pg.evaluate(()=>document.querySelector('#app').innerText)),'list re-renders with the copy');
 // فرم‌ساز: رونوشت از حالت جاری
 for(const mode of ['0','1']){
   await pg.evaluate(m=>localStorage.setItem('fbx.fdmode',m),mode);await go('#/builder/cf');
   ok(await pg.locator('.fd-copy').count()===1,`builder (${mode==='1'?'advanced':'classic'}) has a copy button`);
 }
 await go('#/builder/new');ok(await pg.locator('.fd-copy').count()===0,'no copy button for a new unsaved form');
 await go('#/builder/cf');const n0=await pg.evaluate(()=>DB.get('forms',[]).length);
 await pg.click('.fd-copy');await pg.waitForTimeout(800);
 const b2=await pg.evaluate(()=>({n:DB.get('forms',[]).length,h:location.hash,orig:getForm('cf').title}));
 ok(b2.n===n0+1&&/^#\/builder\//.test(b2.h)&&b2.h!=='#/builder/cf'&&b2.orig==='درخواست خرید','builder copy opens the new form; original unchanged');
 // گزارش‌ها
 await go('#/reports');ok(await pg.locator('.rb-copy').count()===1,'report card has a copy button');
 await pg.click('.rb-copy');await pg.waitForTimeout(800);
 const r=await pg.evaluate(()=>{const rs=DB.get('reports',[]),c=rs.find(x=>x.id!=='rp');return {n:rs.length,c,pf:c&&fltById(c.pfilter),orig:DB.get('reports',[]).find(x=>x.id==='rp').pfilter,nf:DB.get('filters',[]).length};});
 ok(r.n===2&&r.c.title==='گزارش خرید (رونوشت)'&&r.c.base==='cf'&&r.c.chart==='table','report copy with same settings');
 ok(r.c.pub!=='zzz'&&!r.c.sched,'public id (re-derived from the new id) and schedule not copied');
 ok(r.pf&&r.pf.id!=='pf1'&&r.pf.src.id===r.c.id&&r.orig==='pf1'&&r.nf===2,'parameter filter copied and linked to the new report');
 ok(await pg.locator('.rb-copy').count()===2,'report list shows both');
 await go('#/report/rp');ok(await pg.locator('#app .rb-copy, header .rb-copy, .rb-copy').count()>=1,'report designer has a copy button');
 await pg.click('.rb-copy');await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>DB.get('reports',[]).length===3&&/^#\/report\//.test(location.hash)&&location.hash!=='#/report/rp'),'designer copy opens the new report');
 await go('#/report/new');ok(await pg.locator('.rb-copy').count()===0,'no copy button for a new report');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
