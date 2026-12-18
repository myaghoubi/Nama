// 1.103.0: بستهٔ سیستم اطلاعاتی با فرایند ساده (بدون xml؛ چیدمان خودکار) و صفحه‌های پورتال — مسیر ساخت بسته با هوش مصنوعی (docs/AI-PACKAGE-GUIDE.md)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());await ctx.route('**/images.unsplash.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(700);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 // بسته مانند خروجی یک هوش مصنوعی: شناسه‌های خوانا، فرایند بدون xml و مختصات، صفحه‌های پورتال
 const pkg={
  forms:[{id:'f_req',title:'درخواست وام',description:'فرم درخواست',fields:[{id:'name',label:'نام متقاضی',type:'text',required:true},{id:'amount',label:'مبلغ وام',type:'money',unit:'m',required:true},{id:'nid',label:'کد ملی',type:'text',re:'^\\d{10}$',reMsg:'کد ملی ۱۰ رقم است'}]},
         {id:'f_rev',title:'بررسی کارشناس',fields:[{id:'res',label:'نتیجه',type:'select',options:['تأیید','رد'],required:true}]}],
  processes:[{id:'p_loan',name:'فرایند وام',description:'درخواست و بررسی وام',nodes:[
     {id:'s',type:'start',label:'شروع'},{id:'t1',type:'task',label:'ثبت درخواست',formId:'f_req',roles:['متقاضی']},
     {id:'t2',type:'task',label:'بررسی کارشناس',formId:'f_rev',roles:['کارشناس وام']},{id:'g',type:'xor',label:'نتیجه؟'},
     {id:'e1',type:'end',label:'تأیید شد'},{id:'e2',type:'end',label:'رد شد'}],
   edges:[{from:'s',to:'t1'},{from:'t1',to:'t2'},{from:'t2',to:'g'},{from:'g',to:'e2',label:'نتیجه = رد'},{from:'g',to:'e1',label:'پیش‌فرض'}]}],
  reports:[{id:'r1',title:'وام‌ها',v:2,base:'f_req',joins:[],filters:[],comb:'and',dims:[],measures:[{agg:'count'}],cols:[],chart:'kpi',sort:'auto',limit:0,other:true}],
  roles:[{name:'متقاضی',perms:['records']},{name:'کارشناس وام',perms:['records','reports']}],domains:[],
  menu:{groups:[{t:'وام',items:[{k:'fill',ref:'f_req',t:'درخواست وام'},{k:'report',ref:'r1',t:'گزارش'}]}]},
  portal:[{id:'home',title:'خانه',home:true,blocks:[{id:'b1',t:'text',text:'به صندوق وام خوش آمدید'},{id:'b2',t:'form',formId:'f_req',view:'embed'},{id:'b3',t:'link',pageId:'about',label:'دربارهٔ ما'},
      {id:'b4',t:'navbar',brand:'صندوق',items:[{label:'خانه',kind:'page',pageId:'home'},{label:'بیشتر',kind:'none',children:[{label:'دربارهٔ ما',kind:'page',pageId:'about'}]}]}],
     layout:[{t:'f',id:'b4'},{t:'row',cols:[{w:8,wt:12,wm:12,items:[{t:'f',id:'b1'},{t:'f',id:'b2'}]},{w:4,wt:12,wm:12,items:[{t:'f',id:'b3'}]}]}]},
    {id:'about',title:'دربارهٔ ما',blocks:[{id:'a1',t:'rich',html:'<p>ما یک صندوق هستیم</p>'},{id:'a2',t:'report',reportId:'r1',view:'embed'},{id:'a3',t:'text',text:'',lnk:{seq:['self','home:b1']}}],layout:[{t:'heading',text:'معرفی',level:2},{t:'f',id:'a1'},{t:'f',id:'a2'},{t:'f',id:'a3'}]}]};
 const man={format:'dbms-system',formatVersion:1,name:'صندوق وام',description:'نمونهٔ ساخته‌شده با هوش مصنوعی',icon:'users',key:'ai_loan',version:'1'};
 const res=await pg.evaluate(async({pkg,man})=>{
   const blob=await zipMakeZ([{name:'system.json',data:JSON.stringify(man)},{name:'package.json',data:JSON.stringify(pkg)}]);
   const P=await sysPkgRead(new File([blob],'loan.zip'));
   DB.set('portal',[{id:'old',title:'صفحهٔ قبلی',home:true,blocks:[],layout:[]}]);
   const r=sysPkgInstall(P,{});
   const p=DB.get('processes',[]).find(x=>x.sys===r.sid),forms=Store.forms.filter(f=>f.sys===r.sid),v=validateModel(p);
   const pages=portalPages();return {r,p,forms:forms.map(f=>({id:f.id,title:f.title})),errs:v.errors,pages};},{pkg,man});
 const {r,p,forms,pages}=res;
 ok(r.processes===1&&r.forms===2&&r.reports===1&&r.roles===2&&r.pages===2,'package with simple process and portal pages installs (counts)');
 ok(p&&/<userTask[^>]+fb:formId="/.test(p.xml)&&/<bpmndi:BPMNShape/.test(p.xml)&&p.nodes.length===6&&p.status==='active','process built from the simple graph: BPMN XML with diagram + engine graph, active');
 const fReq=forms.find(f=>f.title==='درخواست وام');
 ok(fReq&&fReq.id!=='f_req'&&p.nodes.find(n=>n.label==='ثبت درخواست').formId===fReq.id,'form ids remapped consistently inside the process');
 ok(!res.errs.length,'validateModel: no errors ('+res.errs.join('؛ ')+')');
 const home=pages.find(x=>x.title==='خانه'),about=pages.find(x=>x.title==='دربارهٔ ما');
 ok(pages.length===3&&home&&about&&home.id!=='home'&&about.id!=='about','portal pages appended with new ids');
 ok(pages.filter(x=>x.home).length===1&&pages.find(x=>x.home).id==='old','existing home page stays the only home');
 const bl=k=>home.blocks.find(x=>x.id===k);
 ok(bl('b2').formId===fReq.id&&bl('b3').pageId===about.id&&bl('b4').items[0].pageId===home.id&&bl('b4').items[1].children[0].pageId===about.id,'block references remapped: form, link, navbar (nested)');
 ok(about.blocks.find(x=>x.id==='a2').reportId!=='r1'&&about.blocks.find(x=>x.id==='a3').lnk.seq[1]===home.id+':b1','report reference and linked-content key remapped');
 // اجرای فرایند: شروع پرونده ⇒ وظیفهٔ اول با فرم درست؛ انجام ⇒ وظیفهٔ دوم؛ «رد» ⇒ پایان رد
 const run=await pg.evaluate(()=>{const p=DB.get('processes',[]).find(x=>x.name==='فرایند وام');const c=startCase(p,null);const t1=c.tasks[0];
   const f1=getForm(t1.formId);completeTask(c,t1,null,{[f1.fields[0].id]:'علی',[f1.fields[1].id]:2.5,[f1.fields[2].id]:'0012345678'});
   const c2=casesAll().find(x=>x.id===c.id),t2=c2.tasks.find(x=>x.status!=='done');const f2=getForm(t2.formId);
   completeTask(c2,t2,null,{[f2.fields[0].id]:'رد'});const c3=casesAll().find(x=>x.id===c.id);
   return {t1:t1.label,t2:t2.label,status:c3.status,end:!!(c3.visited||{}).e2&&!(c3.visited||{}).e1};});
 ok(run.t1==='ثبت درخواست'&&run.t2==='بررسی کارشناس'&&run.status==='completed'&&run.end,'the installed process runs: tasks in order, XOR «رد» reaches an end ('+run.status+')');
 // نمای عمومی صفحه
 await go('#/site/'+home.id);await pg.waitForTimeout(500);
 const t=await pg.evaluate(()=>document.querySelector('#app').innerText);
 ok(/به صندوق وام خوش آمدید/.test(t)&&/درخواست وام/.test(t)&&await pg.locator('#app .pg-navbar').count()===1,'portal page renders: text, embedded form and navbar');
 await pg.screenshot({path:SHOTS+'/sysspec-portal.png',fullPage:true});
 // نمودار در طراح
 await go('#/process/'+p.id);await pg.waitForSelector('.djs-container',{timeout:15000}).catch(()=>{});
 ok(await pg.locator('.djs-element[data-element-id="t1"]').count()===1&&await pg.locator('.djs-connection').count()>=5,'designer opens the generated diagram (auto layout)');
 await pg.screenshot({path:SHOTS+'/sysspec-diagram.png'});
 // خطای بسته: گره ناشناخته ⇒ پیام روشن، بدون نصب نیمه‌کاره
 const bad=await pg.evaluate(()=>{const n0=Store.forms.length;try{sysPkgInstall({man:{name:'بد'},pkg:{forms:[{id:'x',title:'x',fields:[]}],processes:[{id:'q',name:'ق',nodes:[{id:'s',type:'start'},{id:'z',type:'robot'}],edges:[]}],reports:[],roles:[],domains:[]}},{});return 'installed';}catch(e){return e.message+'|'+(Store.forms.length===n0);}});
 ok(/robot/.test(bad)&&/\|true$/.test(bad),'unknown node type ⇒ clear error and nothing installed ('+bad+')');

 // نمونه‌های راهنمای هوش مصنوعی (docs/AI-PACKAGE-GUIDE.md) باید واقعاً نصب‌شدنی و درست باشند
 const G=fs.readFileSync(path.join(ROOT,'docs/AI-PACKAGE-GUIDE.md'),'utf8');
 const blocks=[...G.matchAll(/```json\n([\s\S]*?)```/g)].map(m=>m[1]);
 const sec=t=>G.indexOf(t),blockAfter=t=>{const i=sec(t);const m=/```json\n([\s\S]*?)```/.exec(G.slice(i));return m[1];};
 const whole=blocks.filter(b=>!b.includes('...')&&!/^\s*"/.test(b));let parsed=0;whole.forEach(b=>{try{JSON.parse(b);parsed++;}catch{}});
 ok(whole.length>=9&&parsed===whole.length,'every complete JSON example in the guide parses ('+parsed+'/'+whole.length+')');
 const full=JSON.parse(blockAfter('## ۱۵.')),page=JSON.parse(blockAfter('### ۱۰-۶.')),fields=JSON.parse(blockAfter('### ۴-۳.')),doms=JSON.parse(blockAfter('## ۵.'));
 const ex=await pg.evaluate(({full,page,fields,doms})=>{
   full.forms.push({id:'f_doc_fields',title:'نمونهٔ فیلدها',fields});full.domains=doms;
   page.id='pg_doc6';page.home=false;full.portal.push(page);full.reports.push({id:'r_dummy_unused',title:'x',v:2,base:'f_loan_request',joins:[],filters:[],comb:'and',dims:[],measures:[{agg:'count'}],cols:[],chart:'kpi',sort:'auto',limit:0,other:true});
   const r=sysPkgInstall({man:{format:'dbms-system',name:'نمونهٔ راهنما'},pkg:full,fileName:'g.zip'},{});
   const p=DB.get('processes',[]).find(x=>x.sys===r.sid),v=validateModel(p);
   const F=Store.forms.find(f=>f.sys===r.sid&&f.title==='نمونهٔ فیلدها');const g=F.fields.find(x=>x.label==='نام ضامن'),city=F.fields.find(x=>x.label==='شهر');
   const hasG={[F.fields.find(x=>x.label==='ضامن دارد؟').id]:true},noG={[F.fields.find(x=>x.label==='ضامن دارد؟').id]:false};
   const prov=F.fields.find(x=>x.label==='استان').id;
   return {r,errs:v.errors,showY:fieldState(F,g,hasG).show,showN:fieldState(F,g,noG).show,reqY:fieldState(F,g,hasG).req,cities:fOptsDep(city,{[prov]:'اصفهان'}),
     reMsg:fieldReMsg(F.fields.find(x=>x.label==='کد ملی'),'123'),pages:portalPages().filter(x=>x.title==='صفحهٔ اصلی').length};},{full,page,fields,doms});
 ok(ex.r.forms===3&&ex.r.processes===1&&ex.r.pages===2&&!ex.errs.length,'guide §15 package installs; its process validates ('+ex.errs.join('؛ ')+')');
 ok(ex.showY&&!ex.showN&&ex.reqY,'guide §4-3 rules (boolean condition) work');
 ok(ex.cities.join()==='اصفهان,کاشان','guide §5 dependent domain (province → city) works');
 ok(ex.reMsg==='کد ملی باید ۱۰ رقم باشد','guide regex example works');
 const pid=await pg.evaluate(()=>portalPages().filter(x=>x.title==='صفحهٔ اصلی').pop().id);
 await go('#/site/'+pid);await pg.waitForTimeout(600);
 const t2=await pg.evaluate(()=>document.querySelector('#app').innerText);
 ok(/وام بدون بهره|صندوق قرض‌الحسنه/.test(t2)&&await pg.locator('#app .pg-navbar').count()===1&&await pg.locator('#app .swiper').count()>=1,'guide §10-6 page renders (navbar, slider, form)');
 await pg.screenshot({path:SHOTS+'/sysspec-guide.png',fullPage:true});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
