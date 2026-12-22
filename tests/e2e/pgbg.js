// 1.97.0: زمینهٔ ستون‌ها (رنگ، تصویر، شفافیت، تاری) و صفحه‌ها (رنگ، تصویر، ثابت/جابه‌جا با پیمایش) در پورتال؛ خط‌کش و آهنربای ابزار برش؛
// پیش‌نمایش مدل فرایند با فونت برنامه (SVG درون صفحه به‌جای img)؛ رنگ رها کردن روی بوم طراحی فرایند متناسب با تم تیره.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const lum=c=>{const m=String(c).match(/[\d.]+/g);if(!m)return 1;const [r,g,b]=m.map(Number);return (0.2126*r+0.7152*g+0.0722*b)/255;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:860}});
 await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 // تصویر آزمایشی 600×400 (رنگی) به‌صورت data URL
 const IMG=await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=400;const g=c.getContext('2d');g.fillStyle='#e11d48';g.fillRect(0,0,600,400);g.fillStyle='#1d4ed8';g.fillRect(100,100,200,150);return c.toDataURL('image/png');});

 // ---- ۱) زمینهٔ ستون از پنجرهٔ «ستون‌ها» ----
 await pg.evaluate(()=>{const P=portalNewPage('خانه',true);const r=pgNewRow(2);const t={id:'bT',t:'text',text:'سلام'};P.blocks.push(t);r.cols[0].items.push({t:'f',id:'bT'});P.layout.push(r);portalSave([P]);window.__P=P;
   window.__row=r;pgRowProps(r,v=>{window.__done=v;},'d');});
 await pg.waitForSelector('.pg-rt-st');ok((await pg.$$('.pg-rt-st')).length===2,'پنجرهٔ ستون‌ها برای هر ستون دکمهٔ «زمینه» دارد');
 await pg.click('.pg-rt-st >> nth=0');await pg.waitForSelector('.pg-bgdlg');
 await pg.fill('.pg-bg-color','#0ea5e9');await pg.dispatchEvent('.pg-bg-color','input');
 await pg.$eval('.pg-bg-tr',e=>{e.value=40;e.dispatchEvent(new Event('input'));});await pg.$eval('.pg-bg-blur',e=>{e.value=8;e.dispatchEvent(new Event('input'));});
 // تصویر زمینهٔ ستون از همان ابزار برش
 await pg.click('.pg-bg-pick');await pg.waitForSelector('.crk-wrap');
 await pg.setInputFiles('dialog[open] input[type=file]',{name:'a.png',mimeType:'image/png',buffer:Buffer.from(IMG.split(',')[1],'base64')});
 await pg.waitForFunction(()=>{const k=document.querySelector('.crk');return k&&k._kit&&k._kit.cropper&&k._kit.cropper.ready;},null,{timeout:15000});
 await pg.click('.pg-img-ok');await pg.waitForFunction(()=>document.querySelector('.pg-bg-thumb img'));
 const pvOk=await pg.evaluate(()=>{const l=document.querySelector('.pg-bg-pv .pg-bgl');return l&&getComputedStyle(l).opacity==='0.6'&&/blur\(8px\)/.test(getComputedStyle(l).filter);});
 ok(pvOk,'پیش‌نمایش زندهٔ پنجره: شفافیت ۴۰٪ ⇒ opacity ۰٫۶ و تاری ۸px روی تصویر');
 await pg.click('.pg-bg-ok');await pg.waitForFunction(()=>!document.querySelector('.pg-bgdlg'));
 await pg.click('dialog[open] .btn.primary');await pg.waitForFunction(()=>window.__done===true);
 const st=await pg.evaluate(()=>window.__row.cols[0].st);
 ok(st&&st.bg==='#0ea5e9'&&st.tr===40&&st.blur===8&&/^data:image\/jpeg/.test(st.img)&&st.fit==='cover','تنظیم ستون ذخیره شد: رنگ، تصویر (برش‌خورده)، شفافیت، تاری');
 ok(await pg.evaluate(()=>!window.__row.cols[1].st),'ستون بی‌تنظیم زمینه ندارد');
 // ---- ۲) زمینهٔ صفحه در طراح ----
 await pg.evaluate(()=>{const all=portalPages();all[0].layout=[window.__row];portalSave(all);portalDesigner(all[0],[]);});
 await pg.waitForSelector('.pg-pagebg');await pg.click('.pg-pagebg');await pg.waitForSelector('.pg-bgdlg');
 ok(!(await pg.$('.pg-bg-tr'))&&!!(await pg.$('.pg-bg-att')),'پنجرهٔ زمینهٔ صفحه گزینهٔ «ثابت/جابه‌جا با پیمایش» دارد (شفافیت/تاری مخصوص ستون است)');
 await pg.check('.pg-bg-on');await pg.fill('.pg-bg-color','#111827');await pg.dispatchEvent('.pg-bg-color','input');
 await pg.click('.pg-bg-pick');await pg.waitForSelector('.crk-wrap');await pg.setInputFiles('dialog[open] input[type=file]',{name:'a.png',mimeType:'image/png',buffer:Buffer.from(IMG.split(',')[1],'base64')});
 await pg.waitForFunction(()=>{const k=[...document.querySelectorAll('.crk')].pop();return k&&k._kit&&k._kit.cropper&&k._kit.cropper.ready;},null,{timeout:15000});await pg.click('.pg-img-ok');
 await pg.waitForFunction(()=>document.querySelector('.pg-bg-thumb img'));await pg.selectOption('.pg-bg-att','fixed');await pg.click('.pg-bg-ok');
 // ---- ۲ب) زمینه و ظاهر برای هر محتوا (1.98.0): دکمهٔ «زمینه و ظاهر» در نوار هر مورد بوم ----
 await pg.waitForFunction(()=>!document.querySelector('.pg-bgdlg'));
 const nStyle=await pg.$$eval('.fd-style',a=>a.length);ok(nStyle>=2,'نوار هر محتوا و هر گرهٔ چیدمان در بوم دکمهٔ «زمینه و ظاهر» دارد ('+nStyle+')');
 const iBlk=await pg.$$eval('.fd-style',a=>a.findIndex(b=>{const blk=b.closest('.fd-node,.fd-item,[data-nid],.fd-blk')||b.parentElement.parentElement.parentElement;return /سلام/.test(blk.textContent)&&!blk.querySelector('.fd-row');}));
 await pg.click(`.fd-style >> nth=${Math.max(0,iBlk)}`);await pg.waitForSelector('.pg-bgdlg');
 ok(!!(await pg.$('.pg-bg-tr'))&&!!(await pg.$('.pg-bg-blur'))&&!(await pg.$('.pg-bg-att')),'پنجرهٔ زمینهٔ محتوا همان گزینه‌های ستون را دارد (رنگ، تصویر، شفافیت، تاری، فاصله، گردی)');
 await pg.check('.pg-bg-on');await pg.fill('.pg-bg-color','#22c55e');await pg.dispatchEvent('.pg-bg-color','input');
 await pg.$eval('.pg-bg-tr',e=>{e.value=25;e.dispatchEvent(new Event('input'));});await pg.$eval('.pg-bg-blur',e=>{e.value=5;e.dispatchEvent(new Event('input'));});await pg.click('.pg-bg-ok');
 await pg.waitForTimeout(300);
 const bst=await pg.evaluate(()=>{const P=portalPages()[0];const b=P.blocks.find(x=>x.id==='bT');return b&&b.st;});
 ok(bst&&bst.bg==='#22c55e'&&bst.tr===25&&bst.blur===5,'زمینهٔ محتوای «متن» روی خود محتوا ذخیره شد');
 ok(await pg.evaluate(()=>!!document.querySelector('.fd-canvas .pg-hasbg, .pg-design .pg-hasbg')),'بوم طراحی زمینهٔ محتوا را نشان می‌دهد');
 // گره‌های چیدمان: پنل جمع‌شونده و زبانه‌ها با زمینه
 await pg.evaluate(()=>{const all=portalPages();const P=all[0];P.blocks.push({id:'bU',t:'text',text:'درون پنل'},{id:'bV',t:'text',text:'درون زبانه'});
   P.layout.push({t:'panel',title:'پنل آزمون',collapse:true,items:[{t:'f',id:'bU'}],st:{bg:'#f59e0b',tr:10,pad:8,rad:6}},{t:'tabs',tabs:[{title:'یک',items:[{t:'f',id:'bV'}]}],st:{bg:'#a855f7',blur:4}},{t:'heading',text:'سرتیتر',st:{bg:'#ef4444',pad:6}});portalSave(all);});
 const pb=await pg.evaluate(()=>portalPages()[0].bg);ok(pb&&pb.bg==='#111827'&&pb.att==='fixed'&&/^data:image/.test(pb.img),'زمینهٔ صفحه ذخیره شد (رنگ، تصویر، ثابت هنگام پیمایش)');
 // ---- ۳) نمای عمومی ----
 await pg.evaluate(()=>{location.hash='#/site';});await pg.waitForSelector('.pg-pub-bg .pg-gc.pg-hasbg',{timeout:10000});
 const view=await pg.evaluate(()=>{const w=document.querySelector('.pg-pub-bg'),ws=getComputedStyle(w),c=document.querySelector('.pg-gc.pg-hasbg'),cs=getComputedStyle(c),l=c.querySelector(':scope>.pg-bgl'),ls=getComputedStyle(l);
   return {att:ws.backgroundAttachment,bgc:ws.backgroundColor,img:/url\(/.test(ws.backgroundImage),wfull:Math.abs(w.getBoundingClientRect().width-document.querySelector('#app').getBoundingClientRect().width)<2,
     op:ls.opacity,lbg:ls.backgroundColor,lf:ls.filter,bd:cs.backdropFilter||cs.webkitBackdropFilter,pad:cs.paddingTop,rad:cs.borderTopLeftRadius,txt:c.textContent.includes('سلام'),
     txtOnTop:(()=>{const t=[...c.querySelectorAll('*')].find(e=>e.textContent==='سلام');if(!t)return false;const r=t.getBoundingClientRect();const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t.contains(top)||top===t;})()};});
 ok(view.att==='fixed'&&view.bgc==='rgb(17, 24, 39)'&&view.img&&view.wfull,'نمای عمومی: زمینهٔ صفحه هم‌عرض کل ناحیهٔ برنامه با تصویر ثابت هنگام پیمایش');
 ok(view.op==='0.6'&&view.lbg==='rgb(14, 165, 233)'&&/blur\(8px\)/.test(view.lf)&&/blur\(8px\)/.test(view.bd)&&view.pad==='12px'&&view.rad==='10px','ستون: لایهٔ زمینه با شفافیت، تاری تصویر و شیشه‌ای (backdrop-filter)، فاصلهٔ درونی و گردی');
 ok(view.txt&&view.txtOnTop,'محتوای ستون روی لایهٔ زمینه است و دیده/کلیک می‌شود');
 const nodes=await pg.evaluate(()=>{const blk=[...document.querySelectorAll('.pg-blk.pg-hasbg')].find(e=>/سلام/.test(e.textContent)),bl=blk&&blk.querySelector(':scope>.pg-bgl');
   const det=[...document.querySelectorAll('details.fl-panel')].find(e=>/پنل آزمون/.test(e.textContent)),tabs=document.querySelector('.fl-tabs.pg-hasbg'),hd=[...document.querySelectorAll('.fl-h')].find(e=>e.textContent==='سرتیتر');
   return {blk:!!blk&&getComputedStyle(bl).opacity==='0.75'&&getComputedStyle(bl).backgroundColor==='rgb(34, 197, 94)'&&/blur\(5px\)/.test(getComputedStyle(blk).backdropFilter),
     det:!!det&&det.classList.contains('pg-hasbg')&&det.firstElementChild.tagName==='SUMMARY'&&getComputedStyle(det.querySelector(':scope>.pg-bgl')).backgroundColor==='rgb(245, 158, 11)'&&getComputedStyle(det).paddingTop==='8px',
     tabs:!!tabs&&/blur\(4px\)/.test(getComputedStyle(tabs).backdropFilter),hd:!!hd&&hd.classList.contains('pg-hasbg')};});
 ok(nodes.blk,'نمای عمومی: محتوای «متن» با رنگ، شفافیت ۲۵٪ و تاری خودش');
 ok(nodes.det&&nodes.tabs&&nodes.hd,'پنل جمع‌شونده (summary همچنان اولین فرزند)، زبانه‌ها و عنوان هم زمینه می‌گیرند');
 await pg.screenshot({path:path.join(SHOTS,'pgbg-public.png')});
 // پیمایش: جابه‌جا
 await pg.evaluate(()=>{const all=portalPages();all[0].bg.att='scroll';portalSave(all);location.hash='#/site/x';location.hash='#/site';});await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('.pg-pub-bg')).backgroundAttachment==='scroll'),'گزینهٔ «با پیمایش جابه‌جا شود» ⇒ background-attachment: scroll');
 // ---- ۴) ابزار برش: خط‌کش و آهنربا ----
 await pg.evaluate(img=>{location.hash='#/';const bb={src:img};window.__bb=bb;portalImageEdit(bb,()=>{window.__imgDone=true;});},IMG);
 await pg.waitForFunction(()=>{const k=document.querySelector('.crk');return k&&k._kit&&k._kit.cropper&&k._kit.cropper.ready;},null,{timeout:15000});
 const rul=await pg.evaluate(()=>{const t=document.querySelector('.crk-top'),l=document.querySelector('.crk-left'),c=document.querySelector('.cropper-container');
   const tr=t.getBoundingClientRect(),lr=l.getBoundingClientRect(),cr=c.getBoundingClientRect();
   const px=(cv)=>{const g=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=0;i<g.length;i+=4)if(g[i]<120&&g[i+1]<140)n++;return n;};
   return {topAbove:Math.abs(tr.bottom-cr.top)<2&&Math.abs(tr.left-cr.left)<2&&Math.abs(tr.width-cr.width)<2,leftOf:Math.abs(lr.right-cr.left)<2&&Math.abs(lr.top-cr.top)<2&&Math.abs(lr.height-cr.height)<2,ink:px(t)>50&&px(l)>50,unit:document.querySelector('.crk-corner').textContent};});
 ok(rul.topAbove&&rul.leftOf&&rul.ink&&rul.unit==='cm','خط‌کش بالا و چپ کادر برش هم‌اندازهٔ آن رسم شده‌اند (واحد پیش‌فرض سانتی‌متر)');
 const S=0.5*96/2.54; // ۰٫۵ سانتی‌متر در ۹۶ DPI به پیکسل تصویر
 const onGrid=v=>Math.abs(v/S-Math.round(v/S))<0.02;
 const d1=await pg.evaluate(()=>{const c=document.querySelector('.crk')._kit.cropper;c.setData({x:13,y:7,width:101,height:55});return c.getData();});
 ok(onGrid(d1.x)&&onGrid(d1.y)&&onGrid(d1.x+d1.width)&&onGrid(d1.y+d1.height),'آهنربا: لبه‌های ناحیهٔ برش روی گام ۰٫۵ سانتی‌متر می‌نشینند ('+[d1.x,d1.y,d1.width,d1.height].map(v=>v.toFixed(1)).join(',')+')');
 // کشیدن روی خط‌کش بالا ⇒ ناحیهٔ افقی
 const tb=await pg.evaluate(()=>{const c=document.querySelector('.crk')._kit.cropper,cd=c.getCanvasData(),r=document.querySelector('.crk-top').getBoundingClientRect(),k=cd.width/cd.naturalWidth;
   return {x0:r.left+cd.left+60*k,x1:r.left+cd.left+300*k,y:r.top+11};});
 await pg.mouse.move(tb.x0,tb.y);await pg.mouse.down();await pg.mouse.move((tb.x0+tb.x1)/2,tb.y,{steps:4});await pg.mouse.move(tb.x1,tb.y,{steps:4});await pg.mouse.up();
 const d2=await pg.evaluate(()=>document.querySelector('.crk')._kit.cropper.getData());
 ok(Math.abs(d2.x-Math.round(60/S)*S)<1.5&&Math.abs(d2.x+d2.width-Math.round(300/S)*S)<1.5&&Math.abs(d2.y-d1.y)<1,'کشیدن روی خط‌کش بالا ناحیهٔ برش افقی را (با آهنربا) تعیین می‌کند');
 // ورود عددی
 await pg.fill('.crk-w','3');await pg.press('.crk-w','Enter');
 const d3=await pg.evaluate(()=>document.querySelector('.crk')._kit.cropper.getData());ok(Math.abs(d3.width-3*96/2.54)<1.5,'عرض عددی ۳ سانتی‌متر ⇒ '+d3.width.toFixed(1)+' پیکسل تصویر');
 // واحد پیکسل و گام ۵۰
 await pg.selectOption('.crk-unit','px');await pg.selectOption('.crk-step','50');
 const d4=await pg.evaluate(()=>{const c=document.querySelector('.crk')._kit.cropper;c.setData({x:37,y:61,width:180,height:120});return c.getData();});
 ok([d4.x,d4.y,d4.x+d4.width,d4.y+d4.height].every(v=>Math.abs(v/50-Math.round(v/50))<0.02)&&await pg.textContent('.crk-corner')==='px','واحد پیکسل با گام ۵۰ و نمایش واحد روی خط‌کش');
 await pg.selectOption('.crk-step','0');const d5=await pg.evaluate(()=>{const c=document.querySelector('.crk')._kit.cropper;c.setData({x:37,y:61,width:181,height:120});return c.getData();});
 ok(Math.abs(d5.x-37)<1&&Math.abs(d5.width-181)<1,'آهنربا خاموش ⇒ مختصات آزاد');
 ok(await pg.evaluate(()=>JSON.parse(localStorage.getItem('fbx.crop')).unit==='px'),'تنظیم واحد و گام برای دفعهٔ بعد به خاطر سپرده می‌شود');
 await pg.click('.pg-img-ok');await pg.waitForFunction(()=>window.__imgDone);
 const sz=await pg.evaluate(()=>new Promise(r=>{const i=new Image();i.onload=()=>r([i.width,i.height]);i.src=window.__bb.src;}));ok(Math.abs(sz[0]-181)<=2&&Math.abs(sz[1]-120)<=2,'خروجی برش همان ناحیهٔ تنظیم‌شده است ('+sz.join('×')+')');
 await pg.evaluate(()=>localStorage.removeItem('fbx.crop'));
 // ---- ۵) پیش‌نمایش مدل فرایند با فونت برنامه ----
 await pg.evaluate(()=>{const svg='<svg xmlns="http://www.w3.org/2000/svg" width="300" height="120" viewBox="0 0 300 120"><defs><marker id="m1"><path d="M0 0L5 5"/></marker></defs><rect x="10" y="10" width="120" height="60" fill="#fff" stroke="#000"/><text x="20" y="45" style="font-family: Arial">وظیفهٔ آزمایشی</text><path d="M130 40L200 40" marker-end="url(#m1)" stroke="#000"/><script>window.__xss=1</script><a href="javascript:alert(1)"><text onclick="window.__xss=2">x</text></a></svg>';
   const P={id:'pv1',name:'فرایند پیش‌نمایش',status:'draft',nodes:[{id:'s',type:'start'},{id:'t',type:'task'}],edges:[],svg};DB.set('processes',[P]);location.hash='#/process';});
 await pg.waitForSelector('.bp-svgi svg text',{timeout:10000});
 const pv=await pg.evaluate(()=>{const t=document.querySelector('.bp-svgi svg text');const f=getComputedStyle(t).fontFamily;const svg=document.querySelector('.bp-svgi svg');
   return {dir:getComputedStyle(svg).direction,tdir:getComputedStyle(t).direction,f,img:!!document.querySelector('img.bp-prev'),xss:window.__xss,scr:!!svg.querySelector('script'),js:!!svg.querySelector('[href^="javascript"]'),on:!!svg.querySelector('[onclick]'),mk:svg.querySelector('path[marker-end]').getAttribute('marker-end'),mid:svg.querySelector('marker').id};});
 ok(/Vazirmatn/.test(pv.f)&&!pv.img,'پیش‌نمایش مدل در صفحهٔ فرایندها SVG درون صفحه است و متن وظیفه‌ها با فونت برنامه (وزیرمتن) نمایش داده می‌شود: '+pv.f.slice(0,40));
 ok(pv.dir==='ltr'&&pv.tdir==='ltr','متن‌های پیش‌نمایش سر جای خودشان‌اند: SVG مانند خود bpmn-js چپ‌به‌راست چیده می‌شود (جهت راست‌به‌چپ صفحه به آن ارث نمی‌رسد)');
 ok(!pv.xss&&!pv.scr&&!pv.js&&!pv.on,'SVG پیش‌نمایش پاک‌سازی می‌شود (script، javascript:، رویدادهای on)');
 ok(pv.mk===`url(#${pv.mid})`&&pv.mid!=='m1','شناسه‌های SVG پیشوند یکتا می‌گیرند و ارجاع پیکان‌ها درست می‌ماند');
 // ---- ۶) بوم طراحی فرایند در تم تیره: رنگ رها کردن ----
 await pg.evaluate(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});applySettings();
   const P={id:'pd1',name:'مدل تیره',status:'draft',nodes:[],edges:[]};DB.set('processes',[P]);location.hash='#/process/pd1';});
 await pg.waitForSelector('.bpcanvas .djs-container svg',{timeout:20000});
 const dark=await pg.evaluate(()=>{const svg=document.querySelector('.bpcanvas .djs-container svg');const card=getComputedStyle(document.documentElement).getPropertyValue('--card');
   svg.classList.add('new-parent');const a=getComputedStyle(svg).backgroundColor;svg.classList.remove('new-parent');
   svg.classList.add('drop-not-ok');const n=getComputedStyle(svg).backgroundColor;svg.classList.remove('drop-not-ok');return {a,n,card};});
 ok(lum(dark.a)<0.35&&lum(dark.n)<0.4,'تم تیره: زمینهٔ بوم هنگام کشیدن ابزار/وظیفه روشن نمی‌شود ('+dark.a+' / '+dark.n+')');
 // کشیدن واقعی یک وظیفه از جعبه‌ابزار
 const ent=await pg.$('.djs-palette .entry[data-action*="task"]');
 if(ent){const eb=await ent.boundingBox(),cb=await (await pg.$('.bpcanvas .djs-container')).boundingBox();
   await pg.mouse.move(eb.x+eb.width/2,eb.y+eb.height/2);await pg.mouse.down();await pg.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2,{steps:8});await pg.waitForTimeout(150);
   const mid=await pg.evaluate(()=>{const s=document.querySelector('.bpcanvas .djs-container svg');return {bg:getComputedStyle(s).backgroundColor,cls:s.getAttribute('class')||''};});
   await pg.mouse.up();ok(lum(mid.bg)<0.35||mid.bg==='rgba(0, 0, 0, 0)','هنگام کشیدن واقعی وظیفه روی بوم تیره زمینه تیره می‌ماند ('+mid.bg+' '+mid.cls+')');}
 else ok(false,'ابزار وظیفه در جعبه‌ابزار پیدا نشد');
 await pg.screenshot({path:path.join(SHOTS,'pgbg-dark.png')});
 ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
 await b.close();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exit(1);});
