// پورتال (1.83.0): ویرایش درجای متن پیشرفته با TinyMCE در بوم (بدون گفتگو)، تمام‌صفحه و فهرست‌های کشویی TinyMCE،
// رونوشت فرم/گزارش/فرایند و عنوان منو برای بازدیدکنندهٔ غیرعضو، ارسال پاسخ فرم پورتال و دریافت آن روی دستگاه عضو
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await ctx.route('**/rest/v1/**',rt=>rt.abort()); // پایگاه واقعی در دسترس نیست؛ زودتر شکست بخورد
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{const F=(id,l,t,x)=>({id,label:l,type:t||'text',...(x||{})});
   Store.forms=[{id:'fP',title:'درخواست خرید',description:'شرح فرم',fields:[F('cat','دسته'),F('amt','مبلغ','number'),F('att','پیوست','file')]}];
   setRecords('fP',[['لوازم',10],['لوازم',5],['خدمات',7]].map((x,i)=>({id:'r'+i,createdAt:i,data:{cat:x[0],amt:x[1]}})));
   DB.set('reports',[{id:'rp1',title:'خرید به تفکیک دسته',v:2,base:'fP',joins:[],filters:[],comb:'and',dims:[{col:'t0.cat'}],measures:[{agg:'sum',col:'t0.amt'}],cols:[],chart:'bar'}]);
   DB.set('processes',[{id:'p1',name:'فرایند خرید',description:'گردش خرید',status:'active',version:1,xml:blankXml('p1','x'),nodes:[]}]);
   orgPut({id:'o1',name:'سازمان',dev:'d1',tok:'t1'});ORG_ID='o1';DB.set('portal',[]);});
 const tap=async(sel)=>{const bb=await pg.$eval(sel,el=>{el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});await pg.mouse.move(bb.x,bb.y);await pg.mouse.down();await pg.mouse.up();await pg.waitForTimeout(200);};
 // آیا عنصر در مختصات مرکزش واقعاً دیده می‌شود (روی‌اش چیزی نیست)
 const visibleTop=sel=>pg.evaluate(sel=>{const el=[...document.querySelectorAll(sel)].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed').pop();if(!el)return false;const r=el.getBoundingClientRect();if(r.width<4||r.height<4)return false;
   const t=document.elementFromPoint(r.x+r.width/2,r.y+Math.min(r.height/2,12));return !!t&&(el===t||el.contains(t));},sel);

 // ۱) متن پیشرفته: افزودن ⇒ بی‌گفتگو، TinyMCE کامل در همان کادر بوم
 await pg.evaluate(()=>{const p=portalNewPage('خانه',true);portalSave([p]);portalDesigner(p,[]);});await pg.waitForTimeout(300);
 await tap('.fd-pi[data-k="rich"]');
 await pg.waitForSelector('.fd-canvas .pg-inl-ed .tox-tinymce',{timeout:15000});await pg.waitForTimeout(400);
 ok(await pg.$('dialog[open]')===null,'افزودن متن پیشرفته گفتگو باز نکرد');
 ok(await pg.evaluate(()=>!!document.querySelector('.fd-canvas .pg-inl-ed .tox-menubar')&&!!document.querySelector('.fd-canvas .pg-inl-ed .tox-toolbar-overlord')),'TinyMCE با منو و نوار ابزار درون کادر بوم باز شد');
 const edId=await pg.evaluate(()=>tinymce.activeEditor.id);
 await pg.evaluate(()=>{const ed=tinymce.activeEditor;ed.focus();ed.setContent('<h2>سرتیتر</h2><p>بند اول</p>');ed.fire('change');});await pg.waitForTimeout(900);
 ok(await pg.evaluate(()=>{const p=portalPages()[0];return p.blocks.some(b=>b.t==='rich'&&/سرتیتر/.test(b.html||''));}),'محتوای TinyMCE خودکار در بلوک ذخیره شد');

 // ۲) تمام‌صفحه
 await pg.click('.fd-canvas .pg-inl-ed .tox-tbtn[aria-label="Fullscreen"]').catch(async()=>{await pg.evaluate(()=>tinymce.activeEditor.execCommand('mceFullScreen'));});await pg.waitForTimeout(400);
 const fs1=await pg.evaluate(()=>{const c=tinymce.activeEditor.getContainer(),r=c.getBoundingClientRect();return {fs:tinymce.activeEditor.plugins.fullscreen.isFullscreen(),w:r.width,h:r.height,top:document.elementFromPoint(innerWidth/2,innerHeight/2)};});
 ok(fs1.fs&&fs1.w>=1290&&fs1.h>=940,'تمام‌صفحه: ویرایشگر کل پنجره را گرفت ('+Math.round(fs1.w)+'×'+Math.round(fs1.h)+')');
 ok(await pg.evaluate(()=>{const c=tinymce.activeEditor.getContainer();return [[20,20],[innerWidth-30,innerHeight-30],[innerWidth/2,60]].every(([x,y])=>{const t=document.elementFromPoint(x,y);return t&&c.contains(t);});}),'تمام‌صفحه: هیچ بخشی از برنامه (نوار بالا/کشو/دکمهٔ شناور) روی ویرایشگر نیست');
 await pg.screenshot({path:path.join(SHOTS,'portalinl-fullscreen.png')});
 // فهرست کشویی «قالب بلوک» در نوار ابزار
 await pg.click('.tox-fullscreen .tox-tbtn--select[aria-label^="Block"]');await pg.waitForTimeout(300);
 ok(await visibleTop('.tox-menu'),'تمام‌صفحه: فهرست کشویی «Blocks» باز و رو قرار گرفت');
 await pg.screenshot({path:path.join(SHOTS,'portalinl-blocks.png')});
 await pg.evaluate(()=>{const it=[...document.querySelectorAll('.tox-menu .tox-collection__item')].find(x=>/Heading 3/.test(x.textContent));it&&it.click();});await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>/<h3>/.test(tinymce.activeEditor.getContent())),'گزینهٔ «Heading 3» از فهرست کشویی اعمال شد');
 // فهرست اندازهٔ قلم و منوی Insert
 await pg.click('.tox-fullscreen .tox-tbtn--select[aria-label^="Font size"]');await pg.waitForTimeout(250);
 ok(await visibleTop('.tox-menu'),'تمام‌صفحه: فهرست کشویی اندازهٔ قلم دیده می‌شود');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(150);
 await pg.evaluate(()=>{[...document.querySelectorAll('.tox-fullscreen .tox-mbtn')].find(x=>/Table/.test(x.textContent)).click();});await pg.waitForTimeout(250);
 ok(await visibleTop('.tox-menu'),'تمام‌صفحه: منوی Table از نوار منو باز و رو قرار گرفت');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(150);
 // گفتگوی درون TinyMCE (نمونه‌کد): فهرست زبان باید فهرست خود TinyMCE باشد، نه جایگزین جستجوپذیر برنامه
 await pg.evaluate(()=>tinymce.activeEditor.execCommand('codesample'));await pg.waitForTimeout(400);
 ok(await visibleTop('.tox-dialog'),'گفتگوی TinyMCE در تمام‌صفحه روی ویرایشگر باز شد');
 const lb=await pg.evaluate(()=>({selq:!!document.querySelector('.tox-dialog .selq, .tox-dialog [data-selq]'),lb:!!document.querySelector('.tox-dialog .tox-listbox, .tox-dialog select')}));
 ok(lb.lb&&!lb.selq,'گفتگوی TinyMCE: فهرست کشویی بومی TinyMCE است و جستجوگر برنامه آن را تصاحب نکرده');
 await pg.evaluate(()=>{const x=document.querySelector('.tox-dialog .tox-listbox');x&&x.click();});await pg.waitForTimeout(250);
 if(await pg.$('.tox-dialog .tox-listbox'))ok(await visibleTop('.tox-menu'),'فهرست زبان در گفتگوی TinyMCE باز و دیده می‌شود');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(150);await pg.keyboard.press('Escape');await pg.waitForTimeout(150);
 await pg.evaluate(()=>{const d=document.querySelector('.tox-dialog');if(d)[...d.querySelectorAll('button')].find(x=>/Cancel/.test(x.textContent))?.click();});await pg.waitForTimeout(150);
 await pg.evaluate(()=>tinymce.activeEditor.execCommand('mceFullScreen'));await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>!tinymce.activeEditor.plugins.fullscreen.isFullscreen()&&!!document.querySelector('.fd-canvas .pg-inl-ed .tox-tinymce')),'خروج از تمام‌صفحه: ویرایشگر به جای خود در بوم برگشت');
 // پایان ویرایش ⇒ نمایش محتوای ذخیره‌شده
 await pg.click('.fd-canvas .pg-inl-ed .pg-inl-bar .btn');await pg.waitForTimeout(300);
 ok(await pg.evaluate(id=>!tinymce.get(id)&&/بند اول/.test(document.querySelector('.fd-canvas .pg-inl-rich')?.innerText||''),edId),'«پایان ویرایش»: ویرایشگر بسته و محتوا در کادر نمایش داده شد');
 // ویرایش دوباره با کلیک روی کادر و ذخیره هنگام بازگشت به فهرست
 await pg.click('.fd-canvas .pg-inl-rich');await pg.waitForSelector('.fd-canvas .pg-inl-ed .tox-tinymce',{timeout:10000});await pg.waitForTimeout(300);
 await pg.evaluate(()=>{const ed=tinymce.activeEditor;ed.setContent('<p>نسخهٔ دوم</p>');});
 await pg.evaluate(()=>[...document.querySelectorAll('#app .btn')].find(x=>/فهرست صفحه/.test(x.textContent)).click());await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>portalPages()[0].blocks.some(b=>b.t==='rich'&&/نسخهٔ دوم/.test(b.html))&&!(window.tinymce&&tinymce.get().length)),'خروج از طراح: تغییر ذخیره و ویرایشگر جمع شد');
 // واگرد پس از ویرایش درجا
 await pg.evaluate(()=>portalDesigner(portalPages()[0],[]));await pg.waitForTimeout(250);
 await tap('.fd-pi[data-k="text"]');await pg.waitForTimeout(150);await pg.keyboard.type('متن موقت');await pg.evaluate(()=>document.activeElement.blur());await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>portalPages()[0].blocks.some(b=>b.t==='text'&&b.text==='متن موقت')),'متن ساده درجا ذخیره شد');

 // ۳) رونوشت انتشار برای بازدیدکنندهٔ غیرعضو
 await pg.evaluate(()=>{const P=portalNewPage('درباره');const h=portalPages()[0];
   const add=(pg,b)=>{pg.blocks.push(b);pg.layout.push({t:'f',id:b.id});};
   add(h,{id:'bf',t:'form',formId:'fP',view:'embed'});add(h,{id:'bf2',t:'form',formId:'fP',view:'button'});
   add(h,{id:'br',t:'report',reportId:'rp1',view:'embed'});add(h,{id:'br2',t:'report',reportId:'rp1',view:'button'});
   add(h,{id:'bp',t:'process',procId:'p1',view:'embed'});
   add(h,{id:'bm',t:'menu',items:[{pageId:P.id,label:''}]});add(h,{id:'bl',t:'link',pageId:P.id,label:''});
   portalSave([h,P]);});
 const snap=await pg.evaluate(async()=>{const s=await pgSnapPages(portalPages());const h=s[0],B=id=>h.blocks.find(x=>x.id===id);
   const pub=(s.find(p=>p.id==='__pub')||{}).pub||{};
   return {s,pub,p:B('bp')._proc,orig:portalPages().some(p=>p.id==='__pub'),legacy:!!(B('bf')._form||B('br')._rhtml)};});
 ok(snap.pub.forms&&snap.pub.forms.fP&&snap.pub.forms.fP.title==='درخواست خرید'&&(snap.pub.fill||[]).includes('fP')&&!snap.legacy,'انتشار: تعریف کامل فرم (بدون تبدیل) در صفحهٔ پنهان __pub و فرم در فهرست پرکردنی‌ها');
 ok(snap.pub.reports&&snap.pub.reports.rp1&&!snap.pub.reports.rp1.sched&&(snap.pub.recs.fP||[]).length===3&&snap.pub.recs.fP.every(r=>!('att' in r.data)),'انتشار: تعریف گزارش و رکوردهای فرم منبع (بدون مقدار فیلد پیوست) برای اجرای زندهٔ گزارش');
 ok(snap.p&&snap.p.name==='فرایند خرید'&&/bpmn/i.test(snap.p.xml),'رونوشت فرایند: نام و نمودار BPMN');
 ok(!snap.orig,'صفحهٔ __pub فقط در نسخهٔ انتشار است؛ دادهٔ محلی دست نخورد');

 // ۴) بازدیدکننده: دستگاهی که فرم/گزارش/صفحه‌ها را ندارد؛ پاسخ پایگاه اصلی شبیه‌سازی می‌شود
 await pg.evaluate(s=>{window.__SUB=[];window.__keep={forms:Store.forms,rep:DB.get('reports',[]),proc:DB.get('processes',[]),portal:DB.get('portal',[]),org:ORG_ID,dirRpc};
   Store.forms=[];DB.set('reports',[]);DB.set('processes',[]);DB.set('portal',[]);ORG_ID=null;
   dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return a.o==='o1'?s:null;if(fn==='fb_portal_submit'){__SUB.push(a);return 'sub1';}throw new Error('unexpected '+fn);};
   history.replaceState(null,'','#/o1');viewPortalPublic('o1');},snap.s);
 await pg.waitForTimeout(1500);
 const vt=await pg.evaluate(()=>document.querySelector('#app').innerText);
 ok(/درباره/.test(vt)&&!/فرمی انتخاب نشده|گزارشی انتخاب نشده|فرایندی انتخاب نشده/.test(vt),'بازدیدکننده: عنوان منو/پیوند از صفحه‌های منتشرشده و هیچ «انتخاب نشده»‌ای');
 ok(await pg.evaluate(()=>[...document.querySelectorAll('.pg-menu a, .pg-menu button')].some(a=>/درباره/.test(a.textContent))),'بازدیدکننده: منو با عنوان صفحهٔ «درباره» نمایش داده شد');
 await pg.waitForTimeout(600);
 ok(await pg.evaluate(()=>{const v=document.querySelector('.pg-pub .pg-rview');return !!v&&!!v.querySelector('canvas')&&/۳ ردیف|3 ردیف/.test(v.textContent)&&!document.querySelector('.pg-pub .pg-rsnap');}),'بازدیدکننده: گزارش زنده با نمودار canvas از همان موتور گزارش‌ساز (نه تصویر ایستا)');
 ok(await pg.$('.pg-pub .pg-bpmn')!==null&&/فرایند خرید/.test(vt)&&!/شروع فرایند/.test(vt),'بازدیدکننده: نمودار فرایند بدون دکمهٔ شروع');
 ok(await pg.$('.pg-pub .pg-formwrap')!==null&&/دسته/.test(vt),'بازدیدکننده: فرم درون کادر نمایش داده شد');
 await pg.screenshot({path:path.join(SHOTS,'portalinl-visitor.png'),fullPage:true});
 // دکمهٔ گزارش ⇒ گفتگو با همان تصویر
 await pg.evaluate(()=>[...document.querySelectorAll('.pg-pub .btn')].find(x=>/باز کردن گزارش/.test(x.textContent)).click());await pg.waitForTimeout(300);
 await pg.waitForTimeout(300);
 ok(await pg.$('dialog[open] .pg-rview canvas')!==null,'بازدیدکننده: دکمهٔ «باز کردن گزارش» گزارش زنده را در گفتگو نشان داد');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open]')].forEach(d=>d.close()));
 // ارسال فرم
 await pg.evaluate(()=>{const w=document.querySelector('.pg-pub .pg-formwrap');const inp=[...w.querySelectorAll('input')].filter(i=>i.type!=='hidden');inp[0].value='لوازم';inp[0].dispatchEvent(new Event('input',{bubbles:true}));
   if(inp[1]){inp[1].value='12';inp[1].dispatchEvent(new Event('input',{bubbles:true}));}});
 await pg.evaluate(()=>[...document.querySelectorAll('.pg-pub .pg-formwrap .btn')].find(x=>x.textContent.trim()==='ارسال').click());await pg.waitForTimeout(400);
 const sub=await pg.evaluate(()=>__SUB);
 ok(sub.length===1&&sub[0].o==='o1'&&sub[0].f==='fP'&&sub[0].data&&sub[0].data.cat==='لوازم','ارسال پاسخ با fb_portal_submit(o,f,data) به صندوق پورتال');
 ok(await pg.$('.pg-pub .pg-sent')!==null,'پس از ارسال پیام «پاسخ شما ثبت شد»');
 ok(await pg.evaluate(()=>recordsOf('fP').length===3),'بازدیدکننده هیچ رکورد محلی نمی‌سازد');
 // تابع سمت سرور هنوز اجرا نشده ⇒ پیام روشن
 await pg.evaluate(()=>{dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return a.o==='o1'?window.__snap:null;throw new Error('Could not find the function public.fb_portal_submit');};});
 await pg.evaluate(s=>{window.__snap=s;history.replaceState(null,'','#/o1');viewPortalPublic('o1');},snap.s);await pg.waitForTimeout(800);
 await pg.evaluate(()=>{const w=document.querySelector('.pg-pub .pg-formwrap');const i=w.querySelector('input');i.value='x';i.dispatchEvent(new Event('input',{bubbles:true}));[...w.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='ارسال').click();});
 await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>/روی سرور فعال نشده/.test(document.body.innerText)&&!!document.querySelector('.pg-pub .pg-formwrap')),'بدون تابع سرور: پیام «هنوز فعال نشده» و فرم سر جایش می‌ماند');

 // ۵) دستگاه عضو: دریافت صندوق پورتال ⇒ رکورد (یک‌بار)، تأیید، و برگرداندن فرم ناشناخته
 await pg.evaluate(()=>{const k=__keep;Store.forms=k.forms;DB.set('reports',k.rep);DB.set('processes',k.proc);DB.set('portal',k.portal);ORG_ID=k.org;
   window.__CALLS=[];const rows=[{id:11,form:'fP',data:{cat:'خدمات',amt:3},at:'2026-12-17T08:00:00Z'},{id:12,form:'gone',data:{},at:'2026-12-17T08:01:00Z'}];
   dirRpc=async(fn,a)=>{__CALLS.push([fn,a]);if(fn==='fb_portal_inbox_take_dev')return rows;return true;};});
 const n1=await pg.evaluate(()=>portalInboxPull(true));
 const st=await pg.evaluate(()=>({recs:recordsOf('fP').filter(r=>r.id==='pi-11'),calls:__CALLS}));
 ok(n1===1&&st.recs.length===1&&st.recs[0].data.cat==='خدمات'&&st.recs[0].source&&st.recs[0].source.public,'دریافت پاسخ پورتال ⇒ رکورد pi-11 با برچسب «پورتال عمومی»');
 const take=st.calls.find(c=>c[0]==='fb_portal_inbox_take_dev'),ack=st.calls.find(c=>c[0]==='fb_portal_inbox_ack_dev'),rel=st.calls.find(c=>c[0]==='fb_portal_inbox_release_dev');
 ok(take&&take[1].d==='d1'&&take[1].tok==='t1'&&ack&&JSON.stringify(ack[1].ids)==='[11]'&&rel&&JSON.stringify(rel[1].ids)==='[12]','گواهی دستگاه عضو؛ تأیید ردیف واردشده و برگرداندن فرم ناشناخته');
 const n2=await pg.evaluate(()=>portalInboxPull(true));
 ok(n2===0&&await pg.evaluate(()=>recordsOf('fP').filter(r=>r.id==='pi-11').length===1),'دریافت دوباره همان ردیف رکورد تکراری نمی‌سازد');
 ok(await pg.evaluate(async()=>{dirRpc=async()=>{throw new Error('x');};ORG_ID=null;return await portalInboxPull(true)===0;}),'بدون عضویت/گواهی هیچ درخواستی نمی‌رود');

 // دکمهٔ دستی در صفحهٔ مدیریت پورتال
 await pg.evaluate(()=>{ORG_ID='o1';window.__CALLS=[];dirRpc=async(fn,a)=>{__CALLS.push(fn);if(fn==='fb_portal_inbox_take_dev')return [{id:21,form:'fP',data:{cat:'دستی'},at:'2026-12-17T09:00:00Z'}];return true;};viewPortal();});await pg.waitForTimeout(250);
 ok(await pg.$('.pg-pull')!==null,'صفحهٔ پورتال: دکمهٔ «دریافت پاسخ‌های پورتال» برای صفحه‌های دارای فرم');
 await pg.click('.pg-pull');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>recordsOf('fP').some(r=>r.id==='pi-21')&&__CALLS.includes('fb_portal_inbox_ack_dev')),'دکمهٔ دستی پاسخ تازه را دریافت و تأیید کرد');
 ok(!errs.length,'بدون خطای جاوااسکریپت'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})().catch(e=>{console.error(e);process.exit(1);});
