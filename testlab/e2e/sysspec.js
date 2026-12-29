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
 // بخش ۱۶: فروشگاه با کارت، فیلتر، دسترسی، فرم پروفایل، جستجو، سبد و ارجاع چیدمان؛ و بخش ۱۱-۱: فایل‌ها
 const shop=JSON.parse(blockAfter('## ۱۶.')),files=JSON.parse(blockAfter('### ۱۱-۱.'));
 const sh=await pg.evaluate(async({shop,files})=>{
   const jpg=await new Promise(r=>{const c=document.createElement('canvas');c.width=c.height=40;c.getContext('2d').fillRect(0,0,30,30);c.toBlob(async b=>r(new Uint8Array(await b.arrayBuffer())),'image/jpeg');});
   const r0=files.records.f_shop_goods[0];Object.assign(r0.data,{cat:'کتاب',brand:'سپهر',price:90000,desc:'چاپ دوم'});files.records.f_shop_brandinfo=[{id:'rec_brand_1',createdAt:1,data:{brand:'سپهر',country:'ایران'}}];
   const bl=await zipMakeZ([{name:'system.json',data:JSON.stringify({format:'dbms-system',formatVersion:2,name:'فروشگاه راهنما',data:{included:true,demo:false}})},{name:'package.json',data:JSON.stringify(shop)},{name:'data.json',data:JSON.stringify(files)},{name:files.files[0].path,data:jpg}]);
   DB.set('portal',[]);const P=await sysPkgRead(new File([bl],'shop.zip')),r=await sysPkgInstallAll(P,{withData:true,real:true}),F=t=>Store.forms.find(f=>f.sys===r.sid&&f.title===t),g=F('کالاها'),o=F('سفارش'),ro=DB.get('roles',[]).find(x=>x.name==='فروشندهٔ فروشگاه'),mn=sysmGet(r.sid),rec=recordsOf(g.id)[0],pic=await FS.get(rec.data.photo[0].id);
   const pages=portalPages(),home=pages.find(p=>p.title==='فروشگاه نمونه'),bk=k=>home.blocks.find(b=>b.t===k),card=DB.get('cards',[]).find(c=>c.sys===r.sid),flt=DB.get('filters',[]).find(c=>c.sys===r.sid),rep=DB.get('reports',[]).find(x=>x.sys===r.sid),n0=Store.forms.length;pgCartEnsure(bk('cart'));
   return {r,home:home.id,pic:!!pic&&pic.blob.size>0,acl:ro.acl.forms[g.id]==='read'&&ro.acl.fields[o.id+'/address']==='read'&&ro.acl.reports[rep.id]==='deny'&&ro.acl.sys[r.sid]==='allow'&&ro.acl.smenu[r.sid+'/'+mn.groups[0].items[2].id]==='deny',prof:!!roleProfForm(ro),x:domXValue('d_shop_brand','سپهر','country'),
     card:bk('recs').cardId===card.id&&card.src.id===g.id,flt:bk('recs').fltId===flt.id&&fltSrcFields(flt.src).some(m=>m.key==='price'&&fltCtlsFor(m.type).includes('slider')),order:bk('cart').orderForm===o.id&&!!bk('cart').map[g.id],same:Store.forms.length===n0};},{shop,files});console.log(JSON.stringify(sh));
 ok(sh.r.forms===5&&sh.r.cards===1&&sh.r.filters===1&&sh.r.files===1&&sh.pic,'guide §16 + §11-1: forms, card, filter and record picture installed');ok(sh.acl&&sh.prof&&sh.x==='ایران','guide role access, profile form and domain info form work');ok(sh.card&&sh.flt&&sh.order&&sh.same,'guide portal blocks point to the new card, filter and order form; cart needs no repair');
 await go('#/site/'+sh.home);await pg.waitForTimeout(700);const t3=await pg.evaluate(()=>document.querySelector('#app').innerText);
 ok(/کتاب ریاضی/.test(t3)&&/تلفن فروشگاه/.test(t3)&&await pg.locator('#app .pg-cart-add').count()>=1,'shop page shows goods with a cart button and the referenced contact column');
 await pg.fill('.pg-srch-in','ریاضی');await pg.waitForTimeout(400);ok(await pg.locator('.pg-srch-r').count()>=1,'site search finds the goods');await pg.fill('.pg-srch-in','');await pg.click('.pg-cart-add');await pg.waitForTimeout(300);await pg.locator('.pg-cart-b').first().click();await pg.waitForTimeout(400);ok(/کتاب ریاضی/.test(await pg.textContent('dialog[open]')),'cart opens with the item');
 await pg.screenshot({path:SHOTS+'/sysspec-shop.png'});
 await pg.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>d.close()));
 // بخش ۱۷: قابلیت‌های 1.117 تا 1.135
 const svc=JSON.parse(blockAfter('## ۱۷.'));const v17=await pg.evaluate(async svc=>{DB.set('portal',[]);const r=sysPkgInstall({man:{format:'dbms-system',name:'خدمات راهنما'},pkg:svc,fileName:'s.zip'},{}),F=t=>Store.forms.find(f=>f.sys===r.sid&&f.title===t),q=F('درخواست خدمت'),p=DB.get('processes',[]).find(x=>x.sys===r.sid),ro=DB.get('roles',[]).find(x=>x.name==='کارشناس خدمات'),pages=portalPages(),card=DB.get('cards',[]).find(c=>c.sys===r.sid);
   const lines=[{name:'الف',qty:2,fee:300000},{name:'ب',qty:1,fee:500000}],d=calcApply(q,{code:'A1',cat:'نصب',lines,state:'جدید'});setRecords(q.id,[{id:'rec_srv_1',createdAt:1,data:d},{id:'rec_srv_2',createdAt:2,data:calcApply(q,{code:'A2',cat:'تعمیر',lines:[lines[0]]})}]);
   const n=p.nodes.find(x=>x.type==='svc');await connRun(n,{'کد درخواست':'A1'},{id:'c',vars:{},history:[]});const S=recordsOf(q.id).map(x=>x.data.state||'');
   return {total:d.total,level:d.level,chk:q.fields.filter(x=>x.calc!=null).map(x=>fcCheck(q,x)).join(''),dxf:dxfList(q.fields[1]).length,errs:validateModel(p).errors,S,home:ro.acl.homeSys===r.sid,link:pages.some(x=>x.id===card.items[2].pageId),hp:pages.find(x=>x.home).id,lp:pages.find(x=>x.title==='فهرست خدمات').id};},svc);
 ok(v17.total===1100000&&v17.level==='ویژه'&&!v17.chk&&v17.dxf===1,'guide §17 calculated fields and user source '+JSON.stringify(v17));ok(!v17.errs.length&&v17.S.join()==='انجام‌شده,','guide §17 internal connector updates only the matching record');ok(v17.home&&v17.link,'guide §17 default system and card link remapped');
 await go('#/site/'+v17.hp);await pg.waitForTimeout(700);ok(await pg.locator('#app a:has-text("خدمات نصب")').count()===1,'guide §17 card link text');await pg.locator('#app a:has-text("خدمات نصب")').click();await pg.waitForTimeout(700);const t17=await pg.evaluate(()=>document.querySelector('#app').innerText);ok(/A[1۱]/.test(t17)&&!/A[2۲]/.test(t17)&&!await pg.locator('.pg-home-link').count(),'guide §17 link opens the list filtered by the address parameter; home link hidden');
 // بخش ۱۸: قابلیت‌های 1.137 تا 1.147؛ و قالب چاپ بخش ۸-۳
 const ins=JSON.parse(blockAfter('## ۱۸.')),prt=JSON.parse(blockAfter('### ۸-۳.'));const v18=await pg.evaluate(async({ins,prt})=>{DB.set('portal',[]);ins={domains:[],filters:[],cards:[],...ins};const r=sysPkgInstall({man:{format:'dbms-system',name:'بازرسی راهنما'},pkg:ins,fileName:'i.zip'},{}),q=Store.forms.find(f=>f.sys===r.sid&&f.title==='بازدید'),p=DB.get('processes',[]).find(x=>x.sys===r.sid),T=DB.get('prints',[]).find(x=>x.sys===r.sid),rep=DB.get('reports',[]).find(x=>x.sys===r.sid),pages=portalPages();
   const d=calcApply(q,{site:'انبار شرق',kind:'انبار',place:{k:'point',c:[35.7,51.4]},parts:[{part:'پیچ',cnt:4,fee:1000},{part:'مهره',cnt:2,fee:500}],defects:[{what:'ترک'}]}),rec={id:'rec_ins_1',createdAt:1,data:d};setRecords(q.id,[rec]);
   const x=document.createElement('div');const out=prtFill(T.body,q,rec,{});x.append(typeof out==='string'?document.createRange().createContextualFragment(out):out);
   const t=await procAutoTest(p,{nodes:p.nodes,edges:p.edges},{runs:20}),run=rbRun(rep),fr=h('div',{},buildFormUI(q,d).el);document.body.append(fr);const modes=[fr.querySelectorAll('.sf-tbl .form-fields').length,fr.querySelectorAll('.sf-sw .swiper-slide').length];fr.remove();
   const f2={id:'f_loan_request',title:'x',fields:[{id:'applicant',label:'ن',type:'text'},{id:'amount',label:'م',type:'number'}]},y=document.createElement('div'),o2=prtFill(prt.body,f2,{id:'z',data:{applicant:'مریم',amount:1200}},{});y.append(typeof o2==='string'?document.createRange().createContextualFragment(o2):o2);
   return {prints:r.prints,src:T.src.id===q.id,txt:x.textContent,rows:x.querySelectorAll('tr').length,t,errs:validateModel(p).errors,map:rbMapPts(rep,run,rbMapCfg(rep,run.srcs)).pts.length,modes,priv:pages.map(z=>z.priv||'').join('|'),nav:q.fields[2].gx.nav.length,o2:y.textContent};},{ins,prt});console.log(JSON.stringify(v18).slice(0,900));
 ok(v18.prints===1&&v18.src&&v18.rows===3&&/پیچ/.test(v18.txt)&&/مهره/.test(v18.txt)&&/بازدید دوباره/.test(v18.txt)&&/مریم/.test(v18.o2),'guide §18 and §8-3 print templates fill values, rows and the condition');
 ok(!v18.errs.length&&v18.t.end.completed===20&&!v18.t.nodes.length,'guide §18 process with an error path runs to the end, both ways');ok(v18.map===1&&v18.nav===2&&v18.modes[0]===2&&v18.modes[1]===2,'guide §18 map report, location options, table and slide subforms');ok(v18.priv==='|بازرس محل','guide §18 sign-in page keeps its role');
 // بخش ۱۹: قابلیت‌های 1.150 تا 1.152
 const fac=JSON.parse(blockAfter('## ۱۹.'));const v19=await pg.evaluate(async fac=>{DB.set('portal',[]);fac={domains:[],filters:[],cards:[],...fac};const r=sysPkgInstall({man:{format:'dbms-system',name:'هیئت علمی راهنما'},pkg:fac,fileName:'f.zip'},{}),q=Store.forms.find(f=>f.sys===r.sid),R=Store.records;R[q.id]=[{id:'m1',createdAt:1,data:{full_name:'مریم',college:'علوم',rank:'استاد',mobile:'0911'}}];Store.records=R;
   const rep=DB.get('reports',[]).find(x=>x.sys===r.sid),P=portalPages(),home=P.find(p=>p.home),list=P.find(p=>p.title==='اعضا'),T=P.find(p=>p.tpl),pub=pgPubCollect(P);
   return {home:home.id,list:list.id,tpl:home.tplId===T.id&&list.tplId===T.id,real:pgReal().length,b:home.blocks.map(b=>b.t).join(),rec:list.blocks.find(b=>b.t==='recs'),fid:q.id,rid:home.blocks.find(b=>b.t==='report').reportId===rep.id,drill:rep.drill,th:pgThemeDef(P),pub:Object.keys(pub.recs[q.id][0].data).sort().join(),nav:home.blocks.find(b=>b.t==='navbar').items[1].pageId===list.id};},fac);
 ok(v19.tpl&&v19.real===2&&v19.b.includes('navbar')&&v19.b.includes('report')&&v19.nav&&v19.rid,'guide §19 template pages are composed and linked',v19);ok(v19.rec.formId===v19.fid&&v19.rec.colsT===2&&v19.rec.colsM===1&&v19.th.sw,'guide §19 columns per device and brightness');
 await go('#/site/'+v19.list);await pg.waitForTimeout(500);const t9=await pg.evaluate(()=>document.querySelector('#app').innerText);ok(/مریم/.test(t9)&&/دانشگاه نمونه/.test(t9)&&!v19.drill.pubShow.includes('mobile'),'guide §19 page renders with the template header and records');
 // بخش ۲۰: قابلیت‌های 1.156 تا 1.159
 const hom=JSON.parse(blockAfter('## ۲۰.'));const v20=await pg.evaluate(async hom=>{DB.set('portal',[]);hom={domains:[],filters:[],cards:[],...hom};const r=sysPkgInstall({man:{format:'dbms-system',name:'املاک راهنما'},pkg:hom,fileName:'h.zip'},{}),q=Store.forms.find(f=>f.sys===r.sid),R=Store.records;R[q.id]=[{id:'u1',createdAt:1,data:{title:'واحد نوساز',area:90,price:4500,desc:'رو به پارک',photos:[{id:'zz_p1',name:'a.jpg',type:'image/jpeg'}]}}];Store.records=R;
   const P=portalPages(),home=P.find(p=>p.home),c=DB.get('cards',[]).find(x=>x.sys===r.sid),nav=home.blocks.find(b=>b.t==='navbar');return {home:home.id,card:c.items[0].type==='slides'&&q.fields.some(f=>f.id===c.items[0].fid)&&home.blocks.find(b=>b.t==='recs').cardId===c.id,srch:nav.srch.forms[0].formId===q.id,il:home.layout.filter(n=>n.il).length};},hom);
 ok(v20.card&&v20.srch&&v20.il===2,'guide §20 card slides, navbar search and inline nodes are remapped',v20);
 await go('#/site/'+v20.home);await pg.waitForTimeout(700);ok(await pg.locator('#app .dc-slides').count()===1&&await pg.locator('#app .pg-inl .pg-ili').count()===2&&await pg.locator('#app .pg-navbar .pg-srch-in').count()===1,'guide §20 page renders slides, one inline row and the navbar search');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
