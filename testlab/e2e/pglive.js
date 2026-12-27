// پورتال (1.86.0): فرم و گزارش زنده (بی‌تبدیل) برای بازدیدکننده، نشانی منحصربه‌فرد هر فرم/گزارش، محتوای «رکوردهای فرم» با کارت و
// فیلتر جمع‌شده، فیلتر روی گزارش، و ساختن/ویرایش کارت و فیلتر از پنجرهٔ محتوا با پشتهٔ فعالیت‌ها (بازگشت به همان محتوا)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.waitForTimeout(300);};
 await pg.goto(`http://localhost:${app.address().port}/`);await boot();
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await boot();
 await pg.evaluate(()=>{
   Store.forms=[{id:'fP',title:'درخواست خرید',fields:[{id:'nm',label:'عنوان',type:'text'},{id:'cat',label:'دسته',type:'select',options:['لوازم','خدمات','فنی']},{id:'amt',label:'مبلغ',type:'number'},{id:'att',label:'پیوست',type:'file'}]}];
   setRecords('fP',[['میز','لوازم',10],['صندلی','لوازم',5],['تعمیر','خدمات',7],['شبکه','فنی',20]].map((x,i)=>({id:'r'+i,createdAt:1000+i,data:{nm:x[0],cat:x[1],amt:x[2],att:[{id:'f'+i,name:'a.pdf'}]}})));
   DB.set('reports',[{id:'rp1',title:'خرید به تفکیک دسته',v:2,base:'fP',joins:[],filters:[],comb:'and',dims:[{col:'t0.cat'}],measures:[{agg:'sum',col:'t0.amt'}],cols:[],chart:'bar',sched:{on:true,chat:'secret'}}]);
   orgPut({id:'o1',name:'سازمان',dev:'d1',tok:'t1'});ORG_ID='o1';DB.set('portal',[]);DB.set('cards',[]);DB.set('filters',[]);});

 // ۱) نشانی منحصربه‌فرد: هنگام ذخیرهٔ فرم/گزارش ساخته و پایدار است
 const ids=await pg.evaluate(()=>{const f=Store.forms[0],r=DB.get('reports',[])[0];Store.forms=[...Store.forms,{id:'fNew',title:'تازه',fields:[]}];
   const n=Store.forms.find(x=>x.id==='fNew');return {f:f.pub,r:r.pub,n:n.pub,same:n.pub===pubIdOf({id:'fNew'}),uniq:new Set([f.pub,r.pub,n.pub]).size===3};});
 ok(/^[0-9a-z]{12}$/.test(ids.f)&&/^[0-9a-z]{12}$/.test(ids.r)&&ids.same&&ids.uniq,'هر فرم و گزارش هنگام ذخیره نشانی منحصربه‌فرد ۱۲ نویسه‌ای و پایدار (یکسان روی همهٔ دستگاه‌ها) می‌گیرد');

 // ۲) پنجرهٔ «نشانی عمومی گزارش» در صفحهٔ گزارش‌ها
 await pg.evaluate(()=>{location.hash='#/reports';});await pg.waitForTimeout(500);
 await pg.click('.rb-pub');await pg.waitForSelector('dialog[open] .pg-pub-url');
 const url=await pg.$eval('dialog[open] .pg-pub-url',e=>e.value);
 ok(url.endsWith('#/o1/r/'+ids.r),'نشانی گزارش: '+url.split('#')[1]);
 ok(/کار نمی‌کند/.test(await pg.textContent('dialog[open] .pg-pub-st')),'پیش از روشن کردن دسترسی عمومی، نشانی غیرفعال اعلام می‌شود');
 await pg.click('dialog[open] .pg-pubon input');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>DB.get('reports',[])[0].pubOn===true)&&/فعال است/.test(await pg.textContent('dialog[open] .pg-pub-st')),'روشن کردن «دسترسی عمومی» گزارش ذخیره شد');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open]')].forEach(d=>d.close()));
 // «لینک عمومی» فرم روی دستگاه سازمان ⇒ همین پنجره
 await pg.evaluate(()=>openPublicLink('form','fP'));await pg.waitForTimeout(150);
 ok((await pg.$eval('dialog[open] .pg-pub-url',e=>e.value)).endsWith('#/o1/f/'+ids.f),'«لینک عمومی» فرم روی دستگاه سازمان: نشانی منحصربه‌فرد پورتال');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open]')].forEach(d=>d.close()));

 // ۳) محتوای «رکوردهای فرم» و ساختن کارت از پنجرهٔ آن با پشتهٔ فعالیت‌ها
 await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForTimeout(300);
 await pg.evaluate(()=>{const p=portalNewPage('خانه',true);portalSave([p]);portalDesigner(p,[]);});await pg.waitForTimeout(300);
 ok(await pg.$('.fd-pi[data-k="recs"]')!==null,'جعبه‌ابزار پورتال: محتوای «رکوردهای فرم»');
 await pg.evaluate(()=>document.querySelector('.fd-pi[data-k="recs"]').scrollIntoView());await pg.click('.fd-pi[data-k="recs"]');await pg.waitForSelector('dialog[open] .pg-ed-recs');
 await pg.selectOption('dialog[open] [data-k="form"]','fP');await pg.waitForTimeout(100);
 ok(await pg.$('dialog[open] .pg-card-new')!==null&&await pg.$('dialog[open] .pg-flt-new')!==null,'پس از انتخاب فرم: دکمه‌های «کارت جدید» و «فیلتر جدید»');
 await pg.fill('dialog[open] .pg-ed-recs input[placeholder^="عنوان بالای"]','درخواست‌ها');
 await pg.click('dialog[open] .pg-card-new');await pg.waitForTimeout(500);
 ok(/#\/cards\/new$/.test(pg.url())&&await pg.$('.act-bar')!==null&&await pg.$eval('.flt-row select',s=>s.value)==='fP','کارت جدید: به طراح کارت با فرم «درخواست خرید» از پیش انتخاب‌شده و نوار پشتهٔ فعالیت‌ها');
 ok(await pg.evaluate(()=>{const P=portalPages()[0];return P.blocks.some(b=>b.t==='recs'&&b.formId==='fP'&&b.title==='درخواست‌ها');}),'محتوای تازه پیش از رفتن به طراح کارت در صفحه ذخیره شد (کار نیمه‌تمام از دست نمی‌رود)');
 await pg.fill('.card input[placeholder^="مثلاً: کارت"]','کارت خرید');
 await pg.click('.crd-des .fd-ph');await pg.click('.fd-pi[data-k="v:nm"]');await pg.waitForTimeout(100);
 await pg.click('.crd-des .fd-ph').catch(()=>{});await pg.click('.fd-pi[data-k="v:amt"]');await pg.waitForTimeout(100);
 const saveTxt=await pg.$eval('.btn.primary:has-text("ذخیره")',b=>b.textContent);
 ok(/ذخیره و استفاده در/.test(saveTxt),'دکمهٔ ذخیرهٔ کارت: «'+saveTxt.trim()+'»');
 await pg.click('.btn.primary:has-text("ذخیره و استفاده")');await pg.waitForTimeout(800);
 const back=await pg.evaluate(()=>({hash:location.hash,dlg:!!document.querySelector('dialog[open] .pg-ed-recs'),card:document.querySelector('dialog[open] [data-k="card"]')?.value,cardName:(crdAll().find(c=>c.name==='کارت خرید')||{}).id,title:document.querySelector('dialog[open] .pg-ed-recs input[placeholder^="عنوان بالای"]')?.value}));
 ok(back.hash==='#/portal'&&back.dlg&&back.card&&back.card===back.cardName&&back.title==='درخواست‌ها','بازگشت به طراح همان صفحه با پنجرهٔ همان محتوا؛ کارت تازه انتخاب‌شده و تنظیم‌های قبلی سر جای خود');
 await pg.screenshot({path:path.join(SHOTS,'pglive-back.png')});
 // فیلتر جدید از همان پنجره
 await pg.click('dialog[open] .pg-flt-new');await pg.waitForTimeout(500);
 ok(/#\/filters\/new$/.test(pg.url()),'فیلتر جدید: به سازندهٔ فیلتر');
 ok(await pg.evaluate(()=>{const s=[...document.querySelectorAll('.flt-cfg select')];return s[0].value==='form'&&s[1].value==='fP';}),'منبع فیلتر از پیش: فرم «درخواست خرید»');
 await pg.fill('.flt-cfg input[placeholder^="مثلاً"]','فیلتر دسته');
 await pg.evaluate(()=>{const s=[...document.querySelectorAll('.flt-cfg select')].find(x=>[...x.options].some(o=>o.value==='cat'));s.value='cat';s.dispatchEvent(new Event('change'));});await pg.waitForTimeout(150);
 await pg.click('.btn.primary:has-text("ذخیره و استفاده")');await pg.waitForTimeout(800);
 const back2=await pg.evaluate(()=>({hash:location.hash,flt:document.querySelector('dialog[open] [data-k="flt"]')?.value,id:(fltAll().find(f=>f.name==='فیلتر دسته')||{}).id,card:document.querySelector('dialog[open] [data-k="card"]')?.value}));
 ok(back2.hash==='#/portal'&&back2.flt===back2.id&&!!back2.card,'فیلتر تازه ساخته و در همان محتوا انتخاب شد (کارت هم مانده است)');
 // ویرایش کارت موجود از پنجره
 await pg.click('dialog[open] .pg-card-edit');await pg.waitForTimeout(500);
 ok(new RegExp('#/cards/'+back.cardName+'$').test(pg.url())&&/در حال ویرایش/.test(await pg.textContent('.act-bar')),'«ویرایش کارت»: همان کارت در طراح، نوار پشته «کارت در حال ویرایش»');
 await pg.click('.crd-meta>summary');await pg.fill('.card input[placeholder^="مثلاً: کارت"]','کارت خرید ۲');await pg.click('.btn.primary:has-text("ذخیره و استفاده")');await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>location.hash==='#/portal'&&!!document.querySelector('dialog[open] .pg-ed-recs')&&crdAll().some(c=>c.name==='کارت خرید ۲')),'پس از ویرایش کارت به همان پنجره برگشت');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .dlg-foot .btn')].find(x=>x.textContent.trim()==='ذخیره').click());await pg.waitForTimeout(300);
 const blk=await pg.evaluate(()=>portalPages()[0].blocks.find(b=>b.t==='recs'));
 ok(blk&&blk.cardId===back.cardName&&blk.fltId===back2.id&&!(await pg.$('dialog[open]')),'ذخیرهٔ محتوا: فرم، کارت و فیلتر در صفحه');
 ok(await pg.evaluate(()=>actAll().length===0),'پشتهٔ فعالیت‌ها خالی شد');

 // ۴) گزارش با فیلتر (بلوک گزارش) + فرم
 await pg.evaluate(()=>{const all=portalPages(),P=all[0];const add=b=>{P.blocks.push(b);P.layout.push({t:'f',id:b.id});};
   const F=fltAll().find(f=>f.name==='فیلتر دسته');
   add({id:'br',t:'report',reportId:'rp1',view:'embed',fltId:F.id});add({id:'bf',t:'form',formId:'fP',view:'embed'});portalSave(all);});
 const snap=await pg.evaluate(async()=>{const s=await pgSnapPages(portalPages());return s;});
 const pub=snap.find(p=>p.id==='__pub').pub;
 ok(pub.forms.fP&&pub.reports.rp1&&!pub.reports.rp1.sched&&Object.keys(pub.cards).length===1&&Object.keys(pub.filters).length===1&&pub.recs.fP.length===4&&pub.recs.fP.every(r=>!r.data.att),'انتشار: فرم، گزارش (بدون زمان‌بندی ارسال)، کارت، فیلتر و رکوردها (بدون پیوست)');
 ok(pub.rpub[ids.r]==='rp1'&&pub.fpub[ids.f]==='fP','نشانی‌های منحصربه‌فرد در انتشار');

 // ۵) بازدیدکنندهٔ بدون داده
 await pg.evaluate(s=>{window.__keep={forms:Store.forms,recs:Store.records,reps:DB.get('reports',[]),cards:DB.get('cards',[]),flts:DB.get('filters',[]),portal:DB.get('portal',[])};
   Store.forms=[];Store.records={};DB.set('reports',[]);DB.set('cards',[]);DB.set('filters',[]);DB.set('portal',[]);ORG_ID=null;window.__S=s;
   dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return a.o==='o1'?window.__S:null;if(fn==='fb_portal_submit'){(window.__SUB=window.__SUB||[]).push(a);return 'ok';}throw new Error('x');};
   location.hash='#/o1';},snap);
 await pg.waitForSelector('.pg-pub .pg-recs .dcard',{timeout:10000});await pg.waitForTimeout(500);
 const v=await pg.evaluate(()=>({cards:document.querySelectorAll('.pg-pub .pg-recs .dcard').length,txt:document.querySelector('.pg-pub .pg-recs').innerText,panelHidden:document.querySelector('.pg-pub .pg-recs .pg-fb-panel').hidden,
   repCanvas:!!document.querySelector('.pg-pub .pg-rview canvas'),meta:document.querySelector('.pg-pub .pg-rview .rb-meta')?.textContent,formFields:[...document.querySelectorAll('.pg-pub .pg-formwrap .lbl, .pg-pub .pg-formwrap label')].map(x=>x.textContent).join('|'),
   virtual:!!VIRTUAL.fP,localForms:Store.forms.length}));
 ok(v.cards===4&&/میز/.test(v.txt)&&/۴ رکورد|4 رکورد/.test(v.txt),'بازدیدکننده: ۴ رکورد با کارت طراحی‌شده (عنوان و مبلغ)');
 ok(v.panelHidden,'فیلتر هنگام نمایش جمع‌شده است');
 ok(await pg.evaluate(()=>!/\bnull\b/.test(document.querySelector('.pg-pub').innerText)&&getComputedStyle(document.querySelector('.pg-pub .pg-fb-n')).display==='none'),'بدون متن «null» و بدون نشان خالی روی دکمهٔ فیلتر');
 ok(v.repCanvas&&/۴ ردیف|4 ردیف/.test(v.meta||''),'گزارش زنده با نمودار و ۴ ردیف');
 ok(!/پیوست/.test(v.formFields)&&/دسته/.test(v.formFields),'فرم واقعی: فیلدهای فرم بدون فیلد پیوست');
 ok(v.virtual&&v.localForms===0,'دادهٔ منتشرشده فقط به‌صورت موقت (VIRTUAL/PUBX) نصب شد؛ فرم‌های محلی دست نخورد');
 await pg.screenshot({path:path.join(SHOTS,'pglive-visitor.png'),fullPage:true});
 // باز کردن فیلتر رکوردها، انتخاب «لوازم» و اعمال
 await pg.click('.pg-pub .pg-recs .pg-fb-btn');await pg.waitForTimeout(150);
 ok(!(await pg.$eval('.pg-pub .pg-recs .pg-fb-panel',e=>e.hidden)),'با زدن روی فیلتر، پنل پارامترها باز شد');
 await pg.evaluate(()=>{const l=[...document.querySelectorAll('.pg-pub .pg-recs .pg-fb-panel label, .pg-pub .pg-recs .pg-fb-panel button.flt-pill')].find(x=>/لوازم/.test(x.textContent));l.click();});
 await pg.click('.pg-pub .pg-recs .pg-fb-apply');await pg.waitForTimeout(200);
 const f1=await pg.evaluate(()=>({n:document.querySelectorAll('.pg-pub .pg-recs .dcard').length,hidden:document.querySelector('.pg-pub .pg-recs .pg-fb-panel').hidden,badge:document.querySelector('.pg-pub .pg-recs .pg-fb-n').textContent}));
 ok(f1.n===2&&f1.hidden&&/۱|1/.test(f1.badge),'اعمال فیلتر «لوازم»: ۲ رکورد، پنل دوباره جمع و نشان «۱ فیلتر فعال»');
 await pg.click('.pg-pub .pg-recs .pg-fb-btn');await pg.click('.pg-pub .pg-recs .pg-fb-clear');await pg.waitForTimeout(150);
 ok(await pg.$$eval('.pg-pub .pg-recs .dcard',a=>a.length)===4,'پاک کردن فیلتر: دوباره ۴ رکورد');
 // فیلتر روی گزارش
 await pg.click('.pg-pub .pg-rview .pg-fb-btn');
 await pg.evaluate(()=>{const l=[...document.querySelectorAll('.pg-pub .pg-rview .pg-fb-panel label, .pg-pub .pg-rview .pg-fb-panel button.flt-pill')].find(x=>/خدمات/.test(x.textContent));l.click();});
 await pg.click('.pg-pub .pg-rview .pg-fb-apply');await pg.waitForTimeout(300);
 ok(/۱ ردیف|1 ردیف/.test(await pg.$eval('.pg-pub .pg-rview .rb-meta',e=>e.textContent)),'فیلتر روی گزارش زنده اعمال شد (۱ ردیف «خدمات»)');
 // نشانی منحصربه‌فرد برای بازدیدکننده
 await pg.evaluate(r=>{location.hash='#/o1/r/'+r;},ids.r);await pg.waitForSelector('.pg-standalone .pg-rview canvas',{timeout:10000});
 ok(await pg.$('.pg-pub-bar a:has-text("خانه")')!==null,'نشانی منحصربه‌فرد گزارش: گزارش زنده به‌تنهایی با دکمهٔ خانه');
 await pg.evaluate(f=>{location.hash='#/o1/f/'+f;},ids.f);await pg.waitForSelector('.pg-standalone .pg-formwrap',{timeout:10000});
 ok(true,'نشانی منحصربه‌فرد فرم: فرم قابل پر کردن');
 await pg.evaluate(()=>{location.hash='#/o1/r/zzzzzzzzzzzz';});await pg.waitForTimeout(500);
 ok(await pg.$('.pg-standalone-miss')!==null,'نشانی ناشناخته: «این نشانی فعال نیست»');
 // ترک پورتال ⇒ دادهٔ منتشرشده برداشته می‌شود
 await pg.evaluate(()=>{location.hash='#/forms';});await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>PUBX===null&&!VIRTUAL.fP),'خروج از پورتال: PUBX و VIRTUAL پاک شد');
 // ۶) محلی: #/site/r/<pub> فقط با دسترسی عمومی
 await pg.evaluate(()=>{const k=window.__keep;Store.forms=k.forms;Store.records=k.recs;DB.set('reports',k.reps);DB.set('cards',k.cards);DB.set('filters',k.flts);DB.set('portal',[]);ORG_ID='';});
 await pg.evaluate(r=>{location.hash='#/site/r/'+r;},ids.r);await pg.waitForTimeout(600);
 ok(await pg.$('.pg-standalone .pg-rview')!==null,'سازمان پیش‌فرض: #/site/r/<pub> گزارش با دسترسی عمومی را نشان می‌دهد');
 await pg.evaluate(()=>{const L=DB.get('reports',[]);delete L[0].pubOn;DB.set('reports',L);location.hash='#/';});await pg.waitForTimeout(200);
 await pg.evaluate(r=>{location.hash='#/site/r/'+r;},ids.r);await pg.waitForTimeout(600);
 ok(await pg.$('.pg-standalone-miss')!==null,'بدون دسترسی عمومی و خارج از پورتال: نشانی فعال نیست');
 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})().catch(e=>{console.error(e);process.exit(1);});
