// 1.111.0: دکمهٔ توکار ایجاد/ویرایش در همهٔ فهرست‌های کشوییِ فرم، گزارش، فیلتر، کارت و دامنه + رفت و برگشت با پشتهٔ فعالیت‌ها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||'/tmp';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 pg.setDefaultTimeout(9000);
 const J=f=>pg.evaluate(f),hash=()=>J(()=>location.hash),W=t=>pg.waitForTimeout(t||500);
 const go=async hs=>{await pg.evaluate(h=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());actSet([]);location.hash='#/x';location.hash=h;},hs);await W(600);};
 const at=async(hs,m)=>ok(await hash()===hs&&await pg.locator('.act-bar').count()===1&&await J(()=>/در حال ویرایش/.test(document.querySelector('.act-bar').textContent)),m+' → '+await hash());
 const use=async()=>{await pg.locator('.btn.primary:has-text("ذخیره و استفاده")').first().click();await W(900);};
 const D='dialog[open] ';
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});fdSetOn(false);
  DB.set('domains',[{id:'d1',name:'استان‌ها',sys:'',parent:'',org:true,items:[{key:'1',value:'تهران',parents:[]}]},{id:'d2',name:'شهرها',sys:'',parent:'d1',items:[{key:'1',value:'ری',parents:['1']}]}]);
  DB.set('forms',[{id:'fa',title:'اشخاص',fields:[{id:'n',label:'نام',type:'text'},{id:'ci',label:'شهر',type:'select',domainId:'d2',options:['ری']}]},{id:'fb',title:'سفارش',fields:[{id:'x',label:'شرح',type:'text'},{id:'lk',label:'شخص',type:'lookup',subformId:'fa'}]}]);
  DB.set('records',{fa:[{id:'r1',createdAt:1,data:{n:'علی',ci:'ری'}}]});
  DB.set('reports',[{id:'rp',title:'آمار اشخاص',v:2,base:'fa',joins:[],filters:[],dims:[],measures:[{agg:'count'}],cols:[],chart:'table'}]);
  DB.set('filters',[{id:'fl',name:'فیلتر اشخاص',src:{type:'form',id:'fa'},items:[{key:'n',ctl:'text',opt:{}}]}]);
  DB.set('cards',[{id:'cr',name:'کارت شخص',src:{type:'form',id:'fa'},w:'md',items:[{id:'i1',type:'val',fid:'n',lbl:'side',sz:'md'},{id:'i2',type:'rep',rid:'rp',lt:''}],layout:[{t:'f',id:'i1'},{t:'f',id:'i2'}]}]);});
 await pg.reload();await W(900);
 // ---- فیلتر: منبع
 await go('#/filters/fl');const src='.flt-cfg .asel';
 ok(await pg.locator(src+' .act-edit').count()===1&&await pg.locator(src+' .act-new').count()===0,'filter source chosen ⇒ embedded edit (pencil), no create button');
 ok(await J(()=>{const a=document.querySelector('.flt-cfg .asel'),s=a.querySelector('select').getBoundingClientRect(),b=a.querySelector('.asel-b').getBoundingClientRect();return b.left>=s.left&&b.right<=s.right&&b.top>=s.top-1&&b.bottom<=s.bottom+1;}),'button sits inside the dropdown box');
 await pg.fill('.flt-cfg input >> nth=0','نام نیمه‌کاره');
 await pg.click(src+' .asel-b');await W();await at('#/builder/fa','pencil opens the chosen form in the stack');
 ok(await pg.inputValue('input[placeholder="مثلاً: ثبت مشتری"]')==='اشخاص','the chosen form is loaded');
 await pg.fill('input[placeholder="مثلاً: ثبت مشتری"]','اشخاص ۲');await use();
 ok(await hash()==='#/filters/fl'&&await pg.inputValue('.flt-cfg input >> nth=0')==='نام نیمه‌کاره'&&await pg.locator('.flt-item').count()===1&&/اشخاص ۲/.test(await pg.locator(src+' select option:checked').textContent()),'back: draft kept, filter fields kept, new form title shown');
 await pg.click(src+' select');await pg.waitForSelector('.selq-foot');
 ok(await pg.locator('.selq-new').count()===1&&/ویرایش فرم «اشخاص ۲»/.test(await pg.textContent('.selq-edit')),'the open list offers both create and edit');
 await pg.screenshot({path:SHOTS+'/selembed-list.png'});await pg.keyboard.press('Escape');
 await pg.selectOption(src+' select','');await W(150);ok(await pg.locator(src+' .act-new').count()===1,'no value ⇒ create (+)');
 // ---- گزارش: فرم پایه و فرم مقصد پیوند
 await go('#/report/rp');ok(await pg.locator('.asel:has(.rb-base) .act-edit').count()===1&&await pg.locator('.rb-cfg .btn.act-new').count()===0,'report: base form dropdown has the pencil; old button is gone');
 await pg.selectOption('.rb-add select','eq');await W(200);ok(await pg.locator('.asel:has(.rb-jform) .act-new').count()===1,'report: join target form has create');
 await pg.click('.asel:has(.rb-jform) .asel-b');await W();ok(await hash()==='#/builder/new','join target: create opens the form builder');
 await pg.fill('input[placeholder="مثلاً: ثبت مشتری"]','مقصد');await pg.click('main button:has-text("افزودن فیلد")');await pg.waitForSelector(D);await pg.fill(D+'label.row:has-text("عنوان فیلد") input','کد');await pg.click(D+'.dlg-foot .btn.primary');await W(200);await use();
 ok(await J(()=>location.hash==='#/report/rp'&&document.querySelector('.rb-jform').selectedOptions[0].textContent==='مقصد'&&document.querySelector('.rb-base').value==='fa'),'back: new form is the join target and the base form is unchanged');
 // ---- کارت: فرم منبع، گزارش عنصر
 await go('#/cards/cr');await pg.click('.crd-meta>summary');await pg.click('.flt-row .asel .act-edit');await W();await at('#/builder/fa','card source form edit');await use();
 ok(await hash()==='#/cards/cr'&&await J(()=>document.querySelectorAll('.crd-des .fd-blk, .crd-des .fd-node, .crd-prev dl, .crd-prev [class^=dc-]').length>0),'back in the card designer, elements kept');
 await J(()=>{const c=crdById('cr');crdItemEdit(c,JSON.parse(JSON.stringify(c.items[1])),()=>{});});await pg.waitForSelector(D+'.asel .act-edit');await pg.click(D+'.asel .asel-b');await W();await at('#/report/rp','card report element: edit the chosen report');
 await use();ok(await hash()==='#/cards/cr'&&await pg.locator(D+'.asel select').inputValue()==='rp','back: element dialog reopened with the same report');
 // ---- فرم‌ساز: دامنه و lookup، زنجیرهٔ خودی
 const field=async i=>{await pg.locator('.fcard >> nth='+i).locator('[aria-label="ویرایش"]').click();await pg.waitForSelector(D);};
 await go('#/builder/fa');await field(1);ok(await pg.locator(D+'.btn.act-new').count()===0,'field editor: old button under the list is gone');
 await pg.fill(D+'label.row:has-text("عنوان فیلد") input','شهر محل');await pg.click(D+'label.row:has-text("منبع گزینه‌ها") .act-edit');await W();await at('#/domains/d2','field domain edit opens its values');
 await pg.locator('.btn.primary:has-text("ذخیره و استفاده")').first().click();await W(800);
 ok(await hash()==='#/builder/fa'&&await pg.inputValue(D+'label.row:has-text("عنوان فیلد") input')==='شهر محل'&&await pg.inputValue(D+'label.row:has-text("منبع گزینه‌ها") select')==='d2','back: field dialog with its unsaved label');
 await go('#/builder/fb');await field(1);await pg.click(D+'label.row:has-text("فرم مبدأ") .act-edit');await W();await at('#/builder/fa','lookup source edit');
 await J(()=>{const f=getForm('fa');openFieldEditor(f,{id:'zz',label:'برگشت',type:'lookup',subformId:'fb'},()=>{});});await pg.waitForSelector(D);
 await pg.click(D+'label.row:has-text("فرم مبدأ") .act-edit');await W(300);ok(await hash()==='#/builder/fa'&&await J(()=>actAll().length===1),'a form already open lower in the chain is not opened twice');
 await pg.selectOption(D+'label.row:has-text("فرم مبدأ") select','fa');await W(150);ok(await pg.locator(D+'label.row:has-text("فرم مبدأ") .asel-b:visible').count()===0,'a form cannot open itself from its own field');
 // ---- رکوردها: فیلتر و کارت
 await go('#/records/fa');await pg.selectOption('.rec-fltsel select','fl');await W();
 ok(await pg.locator('.rec-flt-edit').count()===1&&await pg.locator('.rec-viewsel .asel-b').count()===1,'records page: filter and display lists carry the buttons');
 await pg.selectOption('.rec-viewsel select','cr');await W();await pg.click('.rec-card-edit');await W();await at('#/cards/cr','records page: edit card');await J(()=>actCancel(false));await W();ok(await hash()==='#/records/fa','cancel returns to the records');
 // ---- دامنهٔ پدر، سطح سازمانی نقش
 await go('#/domains');await pg.locator('.tabulator-row:has(.tabulator-cell[tabulator-field=name]:text-is("شهرها")) .dom-edit').click();await pg.waitForSelector(D);await pg.locator(D+'input[type=text]').first().fill('شهرهای کشور');
 await pg.click(D+'.asel .act-edit');await W();await at('#/domains/d1','parent domain edit');await pg.locator('.btn.primary:has-text("ذخیره و استفاده")').first().click();await W(800);
 ok(await hash()==='#/domains'&&await pg.locator(D+'input[type=text]').first().inputValue()==='شهرهای کشور'&&/استان‌ها/.test(await pg.locator(D+'.asel select').inputValue()),'back: domain dialog with unsaved name and the same parent');
 await go('#/users/roles');await pg.click('button:has-text("نقش جدید")');await pg.waitForSelector(D);await pg.locator(D+'input[type=text]').first().fill('مدیر استان');
 ok(await pg.locator(D+'.asel .act-new').count()===1,'role: organisational level list has create');await pg.selectOption(D+'.asel select','استان‌ها');await W(150);await pg.click(D+'.asel .act-edit');await W();await at('#/domains/d1','role level: edit domain');
 await pg.locator('.btn.primary:has-text("ذخیره و استفاده")').first().click();await W(800);ok(await pg.locator(D+'input[type=text]').first().inputValue()==='مدیر استان'&&await pg.inputValue(D+'.asel select')==='استان‌ها','back: role dialog restored');
 // ---- پورتال: فرم، گزارش+فیلتر، رکوردها، نوار پیمایش و آکاردئون از رکوردها
 await J(()=>{const p=portalNewPage('خانه',true);p.blocks=[{id:'b1',t:'form',formId:'fa',view:'embed'},{id:'b2',t:'report',reportId:'rp',view:'embed',fltId:'fl'},{id:'b3',t:'recs',formId:'fa',cardId:'cr',fltId:'fl',sort:'new',limit:12},{id:'b4',t:'navbar',items:[],src:{formId:'fa',titleF:'n'}}];
   p.layout=[...p.blocks.map(x=>({t:'f',id:x.id})),{t:'tabs',style:'acc',tabs:[{title:'یک',items:[]},{title:'دو',items:[]}],src:{formId:'fa',titleF:'n',bodyF:['ci']}}];portalSave([p]);window.__p=p.id;});
 const blk=async id=>{await go('#/portal');await pg.evaluate(id=>{const p=portalPages()[0],b=p.blocks.find(x=>x.id===id);portalDesigner(p,[]);portalBlockEdit(JSON.parse(JSON.stringify(b)),()=>{},{page:p});},id);await pg.waitForSelector(D);await W(200);};
 await blk('b1');await pg.click(D+'.asel .act-edit');await W();await at('#/builder/fa','portal form block');await use();ok(await hash()==='#/portal'&&await pg.inputValue(D+'[data-k=target]')==='fa','back to the form block dialog');
 await blk('b2');ok(await pg.locator(D+'.asel .act-edit').count()===2,'portal report block: report and filter both have the pencil');await pg.locator(D+'.asel .act-edit').first().click();await W();await at('#/report/rp','portal report block');await use();ok(await pg.inputValue(D+'[data-k=target]')==='rp'&&await pg.inputValue(D+'[data-k=flt]')==='fl','back: same report keeps its filter');
 await blk('b3');ok(await pg.locator(D+'.asel .act-edit').count()===3&&await pg.locator(D+'.btn.act-new').count()===0,'portal records block: form, card and filter carry the pencil');await pg.screenshot({path:SHOTS+'/selembed-portal.png'});
 await pg.locator(D+'.asel .act-edit').first().click();await W();await use();ok(await pg.inputValue(D+'[data-k=card]')==='cr'&&await pg.inputValue(D+'[data-k=flt]')==='fl','editing the same form keeps card and filter');
 await pg.selectOption(D+'[data-k=form]','fb');await W(150);ok(await pg.locator(D+'.pg-card-new').count()===1&&await pg.locator(D+'.pg-flt-new').count()===1,'another form ⇒ card and filter lists offer create');
 await blk('b4');await pg.fill(D+'input[placeholder^="نام/عنوان"]','برند من');await pg.click(D+'.pg-src .act-edit');await W();await at('#/builder/fa','navbar records source');await use();ok(await pg.inputValue(D+'input[placeholder^="نام/عنوان"]')==='برند من'&&await pg.inputValue(D+'.pg-src [data-k=title]')==='n','back: navbar dialog keeps brand and source fields');
 await J(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 ok(await J(()=>!portalPages()[0].blocks.find(b=>b.id==='b4').brand),'leaving for the builder does not save the unfinished dialog into the page');
 await go('#/portal');await J(()=>portalDesigner(portalPages()[0],[]));await W(300);await pg.evaluate(()=>{const e=document.querySelector('.pg-srcprev').closest('.fd-blk,.fd-node,[class*=fd-]');let x=e;while(x&&!x.querySelector('[aria-label^="ویژگی"],[title^="ویژگی"],[title^="تنظیم"],[aria-label="ویرایش"]'))x=x.parentElement;x.querySelector('[aria-label^="ویژگی"],[title^="ویژگی"],[title^="تنظیم"],[aria-label="ویرایش"]').click();});
 await pg.waitForSelector(D+'.pg-src');await pg.locator(D+'[data-k=multi]').check();await pg.click(D+'.pg-src .act-edit');await W();await at('#/builder/fa','accordion records source');await use();
 ok(await hash()==='#/portal'&&await pg.locator(D+'[data-k=multi]').isChecked()&&await pg.inputValue(D+'.pg-src [data-k=title]')==='n','back: accordion dialog keeps its options');
 await pg.click(D+'.dlg-foot .btn.primary');await W(300);ok(await J(()=>{const n=portalPages()[0].layout.find(x=>x.t==='tabs');return n.multi===true&&n.src.formId==='fa'&&n.tabs.length===2&&!('_rt' in n);}),'accordion saved into the page, no leftover marker');
 // ---- فرایند: وظیفهٔ کاربر و کانکتور درون‌برنامه‌ای
 await J(()=>{installSample();const s=DB.get('processes',[]).find(x=>x.nodes.some(n=>n.type==='task'));s.status='draft';upsert('processes',s);window.__pid=s.id;});const pid=await J(()=>window.__pid);
 const openP=async()=>{await pg.waitForFunction(()=>window.__bpEd&&document.querySelector('.djs-shape'),null,{timeout:20000});await W(1200);};
 await go('#/process/'+pid);await openP();
 const T=await J(()=>{const bp=window.__bpEd,el=bp.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask'&&e.businessObject.get('fb:formId'))[0];bp.get('modeling').updateProperties(el,{'fb:formId':'fa'});bp.get('selection').select(el);return {id:el.id,f:'fa'};});
 await pg.waitForSelector('.asel:has(.bp-form) .act-edit');ok(await pg.locator('.bp-props .btn.act-new:has-text("فرم")').count()===0,'process: old «new form» button is gone');await pg.screenshot({path:SHOTS+'/selembed-process.png'});
 await pg.click('.asel:has(.bp-form) .asel-b');await W();await at('#/builder/'+T.f,'process task form edit');await use();await openP();
 ok(await pg.evaluate(t=>location.hash==='#/process/'+window.__pid&&window.__bpEd.get('selection').get()[0].id===t.id&&document.querySelector('.bp-form').value===t.f,T),'back: the same task is selected with its form');
 await J(()=>{const bp=window.__bpEd,el=bp.get('elementFactory').createShape({type:'bpmn:ServiceTask'});const s=bp.get('modeling').createShape(el,{x:300,y:420},bp.get('canvas').getRootElement());connNodeWrite(s,(e,p)=>bp.get('modeling').updateProperties(e,p),{c:'internal',op:'upd',in:{form:'fa'}});bp.get('selection').select([]);bp.get('selection').select(s);});
 await pg.waitForSelector('.asel:has(.conn-form) .act-edit');await pg.click('.asel:has(.conn-form) .asel-b');await W();await at('#/builder/fa','internal action: form edit');await use();await openP();
 ok(await pg.locator('.conn-form').count()===1&&await pg.inputValue('.conn-form')==='fa','back: internal action still points to the form');
 // ---- بدون دسترسی، غیرفعال
 ok(await J(()=>{const s=h('select',{disabled:true},h('option',{value:'fa'},'x'));const w=actSel(s,'form',()=>{});const a=w.querySelector('.asel-b').hidden;const o=window.actCan,s2=h('select',{},h('option',{value:'gone'},'x'));const w2=actSel(s2,'form',()=>{});return a&&w2.querySelector('.act-new')!==null;}),'disabled list has no button; a deleted reference offers create');
 // ---- موبایل
 await pg.setViewportSize({width:390,height:844});await blk('b3');ok(await J(()=>{const d=document.querySelector('dialog[open] .dlg-body');return d.scrollWidth<=d.clientWidth+1;}),'no horizontal overflow on mobile');await pg.screenshot({path:SHOTS+'/selembed-mobile.png'});
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
