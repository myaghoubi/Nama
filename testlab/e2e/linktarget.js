// 1.117.0: طراح کارت با زبانه‌ها، عنصر «پیوند»، محل باز شدن در ستون نام‌دار پورتال، مقدار پیش‌فرض فیلتر از پارامتر نشانی
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});
 await ctx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const W=n=>pg.waitForTimeout(n),J=(f,a)=>pg.evaluate(f,a),go=async hs=>{await J(h=>{location.hash=h;},hs);await W(700);},shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png'}):null;
 const base=`http://localhost:${app.address().port}/`;
 await pg.goto(base);await J(()=>{DB.set('auth',{on:false});});await pg.reload();await W(600);
 await J(()=>{
   Store.forms=[{id:'fProd',title:'کالا',fields:[{id:'nm',type:'text',label:'نام'},{id:'cat',type:'select',label:'دسته',options:['کتاب','لوازم, متفرقه','بازی']},{id:'amt',type:'number',label:'تعداد'},{id:'web',type:'url',label:'سایت'},{id:'dt',type:'jdate',label:'تاریخ'},{id:'ok',type:'boolean',label:'موجود'}],createdAt:1},
     {id:'fCat',title:'گروه',fields:[{id:'t',type:'text',label:'نام'}],createdAt:2}];
   setRecords('fProd',[{id:'r1',createdAt:1e12,data:{nm:'رمان',cat:'کتاب',amt:5,dt:'1405-02-10',ok:true}},{id:'r2',createdAt:2e12,data:{nm:'خط‌کش & پرگار',cat:'لوازم, متفرقه',amt:15,dt:'1405-03-10',ok:false,web:'https://shop.example/x?y=1'}},{id:'r3',createdAt:3e12,data:{nm:'شطرنج',cat:'بازی',amt:25,dt:'1405-04-10',ok:true}}]);
   setRecords('fCat',[{id:'c1',createdAt:1e12,data:{t:'کتاب'}},{id:'c2',createdAt:2e12,data:{t:'لوازم, متفرقه'}}]);
   DB.set('filters',[{id:'flt1',name:'فیلتر کالا',src:{type:'form',id:'fProd'},items:[{key:'cat',ctl:'multi',opt:{},qp:'cat'},{key:'amt',ctl:'minmax',opt:{},qp:'n'},{key:'nm',ctl:'text',opt:{}}],createdAt:1}]);
   DB.set('portal',[
     {id:'p1',title:'فهرست',home:true,blocks:[{id:'g',t:'recs',formId:'fCat',cardId:'cc',limit:10},{id:'orig',t:'text',text:'محتوای اصلی ستون'},{id:'lk',t:'link',pageId:'p2',label:'همه کالاها',style:'primary'},{id:'hl',t:'hlink',text:'پیوند آزاد',url:'#/site/p2?n=20..',newTab:true}],
       layout:[{t:'row',cols:[{w:4,nid:'n1',nm:'فهرست کناری',items:[{t:'f',id:'g'},{t:'f',id:'lk'},{t:'f',id:'hl'}]},{w:8,nid:'n2',nm:'ناحیهٔ اصلی',items:[{t:'f',id:'orig'}]}]}]},
     {id:'p2',title:'کالاها',blocks:[{id:'r',t:'recs',formId:'fProd',fltId:'flt1',limit:10},{id:'nx',t:'link',pageId:'p3',label:'بعدی'}],layout:[{t:'f',id:'r'},{t:'f',id:'nx'}]},
     {id:'p3',title:'سوم',blocks:[{id:'x',t:'text',text:'متن صفحه سوم'},{id:'m',t:'menu',items:[{pageId:'p2',label:'منو به کالاها'}]}],layout:[{t:'f',id:'x'},{t:'f',id:'m'}]}]);
 });
 // ---- طراح کارت: چیدمان
 await go('#/cards/new');await pg.fill('main input[placeholder^="مثلاً: کارت پرسنلی"]','کارت گروه');
 ok(/ابتدا فرمی را/.test(await pg.textContent('.crd-des')),'بدون فرم: راهنمای انتخاب فرم');
 await pg.selectOption('.card select:has(option:has-text("— انتخاب فرم —"))','fCat');await pg.waitForSelector('.crd-des .fd-pal');
 const bx=s=>pg.locator(s).first().boundingBox();
 let pal=await bx('.fd-pal'),cv=await bx('.fd-canvas');
 ok(pal.x<60&&pal.x+pal.width<=cv.x&&cv.x+cv.width>980,`جعبه‌ابزار سمت چپ و بوم تا لبهٔ راست (${Math.round(pal.x)}/${Math.round(cv.x)}/${Math.round(cv.x+cv.width)})`);
 ok(await pg.locator('.crd-tabs [role=tab]').count()===2&&!await pg.isVisible('.crd-side'),'دو زبانه؛ آغاز با بوم طراحی');
 await pg.click('.fd-pi[data-k="v:t"]');await shot('design');
 await pg.click('.crd-tabs [data-tab=prev]');
 {const s=await bx('.crd-side');ok(!await pg.isVisible('.fd-canvas')&&Math.abs(s.width-cv.width)<3&&Math.abs(s.x-cv.x)<3&&/لوازم/.test(await pg.innerText('.crd-prev')),'زبانهٔ پیش‌نمایش همان جای بوم را پر می‌کند');}
 await shot('preview');await pg.click('.crd-tabs [data-tab=des]');
 // ---- عنصر پیوند
 await pg.click('.fd-pi[data-k="link"]');await pg.waitForSelector('.dc-lk-tx');
 await pg.fill('.dc-lk-tx','کالاهای ');await pg.selectOption('.dc-lk-ins >> nth=0','f:t');
 ok(await pg.inputValue('.dc-lk-tx')==='کالاهای {نام}','درج مقدار فیلد در متن پیوند با برچسب خوانا');
 await pg.selectOption('.dc-lk-page','p2');
 ok(/cat، n/.test(await pg.textContent('.dc-edit')),'پارامترهای پذیرفته‌شدهٔ صفحهٔ مقصد پیشنهاد می‌شوند');
 await pg.click('.dc-lk-add');await pg.fill('.dc-lk-k','cat');await pg.selectOption('.dc-lk-from','t');
 const tos=await pg.$$eval('.dc-edit .pg-to option',a=>a.map(x=>x.textContent));
 ok(tos.includes('همین صفحه')&&tos.some(x=>/جدید/.test(x))&&tos.includes('ستون «ناحیهٔ اصلی»'),'محل باز شدن: همین صفحه، صفحهٔ جدید و ستون‌های نام‌دار');
 await pg.selectOption('.dc-edit .pg-to','p1:n2');await shot('linkdlg');
 ok(/cat=/.test(await pg.textContent('.dc-lk-res')),'نتیجهٔ نشانی در پنجره');
 await pg.click('dialog[open] button:has-text("تأیید")');await W(200);
 await pg.click('.crd-tabs [data-tab=prev]');ok(/کالاهای لوازم/.test(await pg.innerText('.crd-prev')),'متن پیوند با مقدار رکورد');
 {const h0=await J(()=>location.hash);await pg.click('.crd-prev .dc-lnk a');await W(200);ok(await J(()=>location.hash)===h0,'کلیک در پیش‌نمایش طراح را ترک نمی‌کند');}
 await pg.click('main button:has-text("ذخیرهٔ کارت")');await W(400);
 const card=await J(()=>crdAll()[0]);const L=card.items.find(x=>x.type==='link');
 ok(L.lt==='کالاهای {f:t}'&&L.pageId==='p2'&&L.to==='p1:n2'&&L.params[0].k==='cat'&&L.params[0].from==='t','ذخیرهٔ پیوند');
 await J(()=>{const c=crdAll()[0],P=portalPages();P[0].blocks[0].cardId=c.id;portalSave(P);});
 // ---- پورتال: باز شدن در ستون
 await go('#/site/p1');
 const names=()=>pg.$$eval('.pg-inbox .pg-recs-grid>*',a=>a.map(x=>x.textContent));
 ok(await pg.isVisible('text=محتوای اصلی ستون')&&await pg.locator('.dc-lnk a').count()===2,'صفحه با محتوای اصلی ستون');
 await pg.click('.dc-lnk a:has-text("لوازم")');await W(500);
 let n=await names();ok(n.length===1&&/پرگار/.test(n[0]),'مقصد در ستون با فیلترِ مقدار فیلد (گزینهٔ دارای ویرگول) باز شد: '+n.length);
 ok(!await pg.isVisible('text=محتوای اصلی ستون')&&await J(()=>location.hash)==='#/site/p1'&&await pg.isVisible('.dc-lnk a'),'محتوای اصلی پنهان و صفحه سر جایش');
 await shot('incol');
 await pg.click('.dc-lnk a:has-text("کتاب")');await W(400);n=await names();ok(n.length===1&&/رمان/.test(n[0]),'پیوند دیگر همان ستون را عوض می‌کند');
 await pg.click('.pg-inbox .pg-fb-btn');await pg.click('.pg-inbox .pg-fb-clear');await W(300);ok((await names()).length===3,'پاک کردن فیلتر کاربر برنمی‌گردد');
 await pg.click('.pg-inbox a:has-text("بعدی")');await W(300);ok(/متن صفحه سوم/.test(await pg.innerText('.pg-inbox'))&&await J(()=>location.hash)==='#/site/p1','پیوند «همین صفحه» درون ستون می‌ماند');
 await pg.click('.pg-in-back');await W(300);ok((await names()).length===1,'بازگشت در ستون');
 await pg.click('.pg-in-x');ok(await pg.isVisible('text=محتوای اصلی ستون')&&await pg.locator('.pg-inbox').count()===0,'بستن ⇒ محتوای اصلی');
 // دکمه و پیوند و منو و نوار
 await J(()=>{const P=portalPages();const b=id=>P[0].blocks.find(x=>x.id===id);b('lk').to='p1:n2';b('hl').to='p1:n2';P[2].blocks[1].to='p1:n2';
   P[0].blocks.push({id:'nb',t:'navbar',look:'light',to:'p1:n2',items:[{label:'نوار سوم',kind:'page',pageId:'p3'},{label:'بیرونی',kind:'url',url:'https://ext.example/a',to:'_blank'},{label:'درون‌قاب',kind:'url',url:'https://ext.example/b'}]});P[0].layout.unshift({t:'f',id:'nb'});portalSave(P);});
 await ctx.route('https://ext.example/**',r=>r.fulfill({contentType:'text/html',body:'<b>EXT</b>'}));
 await go('#/site/p2');await go('#/site/p1');
 await pg.click('a:has-text("همه کالاها")');await W(300);ok((await names()).length===3,'دکمهٔ صفحه در ستون');
 await pg.click('a:has-text("پیوند آزاد")');await W(300);ok((await names()).length===1,'پیوند آزاد به صفحهٔ پورتال با بازهٔ «20..»');
 await pg.click('.pg-navbar a:has-text("نوار سوم")');await W(300);ok(/متن صفحه سوم/.test(await pg.innerText('.pg-inbox')),'نوار پیمایش: پیش‌فرض نوار = ستون');
 await pg.click('.pg-navbar a:has-text("درون‌قاب")');await W(600);ok(await pg.frameLocator('.pg-inframe').locator('b').innerText()==='EXT','نشانی بیرونی در قاب ستون');
 {const [pop]=await Promise.all([ctx.waitForEvent('page'),pg.click('.pg-navbar a:has-text("بیرونی")')]);await pop.waitForURL('**/a').catch(()=>{});ok(/ext\.example\/a/.test(pop.url()),'زبانهٔ تازه برای یک مورد');await pop.close();}
 // از صفحهٔ دیگر: رفتن به صفحهٔ ستون و باز کردن مقصد
 await go('#/site/p3');await pg.click('.pg-menu-link');await W(700);ok(await J(()=>location.hash)==='#/site/p1'&&(await names()).length===3,'ستون در صفحهٔ دیگر ⇒ به آن صفحه می‌رود و مقصد همان‌جا باز می‌شود');
 // از درون برنامه (صفحهٔ رکوردها)
 await go('#/records/fCat');await pg.locator('.dc-lnk a:has-text("کتاب")').first().click();await W(800);n=await names();ok(n.length===1&&/رمان/.test(n[0])&&await J(()=>location.hash)==='#/site/p1','پیوند کارت در صفحهٔ رکوردها');
 // ستون حذف‌شده ⇒ همان صفحه
 await J(()=>{const P=portalPages();P[2].blocks[1].to='p1:zz';portalSave(P);});await go('#/site/p3');await pg.click('.pg-menu-link');await W(500);ok(await J(()=>location.hash)==='#/site/p2','ستون حذف‌شده ⇒ مقصد در همین صفحه');
 // ---- نشانی مستقیم با پارامتر و صفحهٔ رکوردها
 await go('#/site/p2?cat=%DA%A9%D8%AA%D8%A7%D8%A8&n=1..9');ok(await pg.locator('.pg-recs-grid>*').count()===1,'صفحهٔ پورتال با پارامتر نشانی');
 const rows=()=>J(()=>/(\S+) از (\S+) رکورد/.test(document.querySelector('.rec-fltn')?.textContent||'')?toEn(RegExp.$1):'all');
 await go('#/records/fProd?n=10..');ok(await rows()==='2','صفحهٔ رکوردها: مسیر دارای «?» و انتخاب خودکار فیلتر');
 await pg.click('.rec-fltrow .flt-bar-btn');await pg.click('.rec-fltrow .flt-bar-clear');await W(300);ok(await rows()==='all','پاک کردن کاربر می‌ماند');
 await J(()=>viewRecords('fProd'));ok(await rows()==='all','بازسازی صفحه پارامتر را دوباره اعمال نمی‌کند');
 await go('#/records/fProd?n=25');ok(await rows()==='1','ورود تازه با پارامتر دیگر');await go('#/records/fCat');await go('#/records/fProd');ok(await rows()==='all','نشانی بی‌پارامتر فیلترِ آمده از پیوند را نگه نمی‌دارد');
 await go('#/records/fProd?x=50%');ok(await J(()=>/کالا/.test(document.querySelector('.bar h1').textContent)),'نشانی ناقص خطا نمی‌دهد');
 // ---- تبدیل مقدارها
 const U=await J(()=>{const q=s=>new URLSearchParams(s),v=(ctl,s,type,f)=>fltQpVal({key:'k',ctl,qp:'a'},{type:type||'text',f},q(s));
   return [v('minmax','a=۵..'),v('minmax','a_min=3&a_max=9'),v('slider','a=7'),v('daterange','a=1405/2/1..1405/2/30','jdate'),v('daterange','a_to=1405-01-05','jdate'),v('bool','a=1','boolean',{yes:'دارد',no:'ندارد'}),v('bool','a=ندارد','boolean',{yes:'دارد',no:'ندارد'}),v('text','a=x'),v('text','b=x'),v('minmax','a=abc')];});
 ok(JSON.stringify(U)===JSON.stringify([{min:5,max:null},{min:3,max:9},{min:7,max:7},{from:'1405-02-01',to:'1405-02-30'},{from:'',to:'1405-01-05'},'yes','no','x',null,null]),'مقدارها برای هر نوع کنترل: '+JSON.stringify(U));
 const D=await J(()=>{const c={src:{type:'form',id:'fProd'}},R=recordsOf('fProd'),f=(it,r)=>{const d=crdLinkDest(c,{type:'link',...it},r);return d&&pgDestHref(d);};
   return [f({dest:'url',url:'https://a.ir/{f:nm}/{_id}',params:[{k:'q',from:'nm'},{k:'z',from:'_t',v:'1'}]},R[1]),f({dest:'url',url:'{f:web}',params:[{k:'q',from:'amt'}]},R[1]),f({dest:'url',url:'{f:web}'},R[0]),f({dest:'url',url:'javascript:alert(1)'},R[0]),f({dest:'url',url:'https://a.ir/#top',params:[{k:'ok',from:'ok'}]},R[0]),f({dest:'page',pageId:'p2',params:[{k:'x',from:'web'}]},R[0])];});
 ok(D[0].startsWith('https://a.ir/'+encodeURIComponent('خط‌کش & پرگار')+'/r2?q=')&&D[0].endsWith('&z=1')&&D[1]==='https://shop.example/x?y=1&q=15'&&D[2]===null&&D[3]===null&&D[4]==='https://a.ir/?ok=1#top'&&D[5]==='#/site/p2','ساخت نشانی از فیلدها: '+JSON.stringify(D.slice(1)));
 // ---- گزارش با پارامتر
 await J(()=>{DB.set('filters',[...DB.get('filters',[]),{id:'pf',name:'پ',src:{type:'report',id:'rp'},items:[{key:'t0.cat',ctl:'single',opt:{},qp:'cat'}]}]);});
 ok(await J(()=>{const o={};const F=fltById('flt1');qpApply('t','x',F,new URLSearchParams('cat=بازی'),o);return JSON.stringify(o.x);})==='{"cat":["بازی"]}','انبار پارامترها');
 await J(()=>{DB.set('filters',DB.get('filters',[]).filter(x=>x.id!=='pf').concat({id:'pf',name:'پ',src:{type:'report',id:'rp'},items:[{key:'t0.cat',ctl:'single',opt:{},qp:'cat'}],createdAt:9}));
   DB.set('reports',[{id:'rp',title:'گزارش کالا',base:'fProd',pfilter:'pf',cols:[{key:'t0.nm'}],filters:[{col:'t0.cat',op:'eq',par:'t0.cat'}],viz:'table',createdAt:1}]);});
 await go('#/rview/rp?cat='+encodeURIComponent('بازی'));ok(/بازی/.test(await pg.textContent('.rb-params .flt-bar-sum')),'پارامتر گزارش از نشانی');
 await pg.click('.rb-params .flt-bar-btn');await pg.click('.rb-params .flt-bar-clear');await W(400);await J(()=>viewReportView('rp'));ok(/بدون فیلتر/.test(await pg.textContent('.rb-params .flt-bar-sum')),'پاک کردن پارامتر گزارش می‌ماند');
 // مسیرهای برنامه درون ستون: گزارش و فرم با همان موتور، صفحه‌های دیگر در قاب
 await go('#/site/p1');const inCol=async u=>{await J(u=>pgOpenIn({url:u},'p1:n2',{nav(){},base:'#/site',pageOf:portalPage,pages:portalPages()},null),u);await W(900);};
 await inCol('#/rview/rp?cat='+encodeURIComponent('کتاب'));ok(/کتاب/.test(await pg.textContent('.pg-inbox .flt-bar-sum'))&&await pg.locator('.pg-inbox .pg-rview').count()===1,'گزارش در ستون با پارامتر');
 await inCol('#/fill/fCat');ok(await pg.locator('.pg-inbox .pg-formwrap input').count()>0,'فرم در ستون');
 await inCol('#/records/fCat');await W(1500);ok(/گروه|لوازم/.test(await pg.frameLocator('.pg-inframe').locator('#app').innerText()),'صفحهٔ برنامه در قاب ستون');
 // ---- طراح فیلتر
 await go('#/filters/flt1');ok(await pg.locator('.flt-qp').count()===3&&await pg.inputValue('.flt-qp >> nth=0')==='cat','طراح فیلتر: پارامتر نشانی هر فیلد');
 await pg.fill('.flt-qp >> nth=2','q name');ok(/\?q_name=/.test(await pg.textContent('.flt-qph >> nth=2')),'نمونهٔ نشانی');await shot('filter');
 await pg.click('main button:has-text("ذخیره")');await W(300);ok(await J(()=>fltById('flt1').items[2].qp)==='q_name','ذخیرهٔ نام پارامتر');
 // ---- پنجره‌های محتوای پورتال
 const edit=async id=>{await J(id=>{const P=portalPages(),b=JSON.parse(JSON.stringify(P[0].blocks.find(x=>x.id===id)));window._eb=b;portalBlockEdit(b,()=>{},{page:P[0]});},id);await W(300);};
 for(const [id,nn] of [['lk','دکمهٔ صفحه'],['hl','پیوند'],['nb','نوار پیمایش']]){await edit(id);const c=await pg.locator('dialog[open] .pg-to').count();const last=pg.locator('dialog[open] .pg-to').last();ok(c>=1&&await last.inputValue()==='p1:n2',nn+': محل باز شدن');if(id==='nb')await shot('navdlg');await last.selectOption('_blank');await pg.click('dialog[open] button.primary:has-text("ذخیره")');await W(200);ok(await J(()=>window._eb.to)==='_blank',nn+': ذخیره');}
 ok(await J(()=>pgToOf({url:'https://a.ir',newTab:true}))==='_blank'&&await J(()=>pgToOf({url:'#/x',newTab:true}))===''&&await J(()=>pgItTo({pageId:'p2'},{newTab:true}))==='','سازگاری با newTab قدیمی');
 // نگاشت شناسهٔ صفحه‌ها در رونوشت
 ok(await J(()=>{const b={t:'navbar',to:'p1:n2',items:[{pageId:'p2',to:'p1:n1',children:[{pageId:'p1'}]}]};pgLinksEach(b,x=>pgToRemap(x,i=>'X'+i));return JSON.stringify(b);})==='{"t":"navbar","to":"Xp1:n2","items":[{"pageId":"Xp2","to":"Xp1:n1","children":[{"pageId":"Xp1"}]}]}','نگاشت مقصد و ستون');
 // ---- بازدیدکنندهٔ ناشناس
 {const T=await J(()=>pgSnapPages(portalPages()).then(r=>JSON.stringify(r)).catch(e=>'ERR '+e));
  const cx2=await b.newContext({viewport:{width:1100,height:900}});await cx2.route('**/fonts.googleapis.com/**',r=>r.abort());await cx2.addInitScript(()=>{localStorage.setItem('fb.sample','1');});const v=await cx2.newPage();v.on('pageerror',e=>errs.push('V '+e));
  await cx2.route('**/rest/v1/**',r=>/fb_portal_get/.test(r.request().url())?r.fulfill({contentType:'application/json',body:T}):r.abort());
  await v.goto(base);await v.waitForTimeout(500);await v.evaluate(t=>{const o=dirRpc;window.dirRpc=undefined;try{dirRpc=async(n,a)=>n==='fb_portal_get'?JSON.parse(t):o(n,a);}catch{}location.hash='#/orgx/p1';},T);await v.waitForTimeout(900);
  await v.click('.dc-lnk a:has-text("کتاب")');await v.waitForTimeout(500);const r=await v.$$eval('.pg-inbox .pg-recs-grid>*',a=>a.map(x=>x.textContent));ok(r.length===1&&/رمان/.test(r[0])&&/#\/orgx\/p2\?cat=/.test(await v.getAttribute('.pg-in-new','href')),'بازدیدکننده: ستون و فیلتر از دادهٔ منتشرشده');await cx2.close();}
 // ---- موبایل
 await pg.setViewportSize({width:390,height:800});await go('#/cards/'+card.id);await shot('mob');
 {const p=await bx('.fd-pal'),t=await bx('.crd-tabs'),c=await bx('.fd-canvas');ok(p.y<t.y&&t.y<c.y&&await J(()=>document.documentElement.scrollWidth<=391),'موبایل: نوار ابزار، زبانه‌ها، بوم زیر هم');}
 await pg.click('.crd-tabs [data-tab=prev]');ok(await pg.isVisible('.crd-prev')&&!await pg.isVisible('.fd-pal'),'موبایل: پیش‌نمایش');
 await go('#/site/p1');await pg.locator('.dc-lnk a').first().click();await W(900);{const c=await bx('.pg-inbox');ok(c.y>-5&&c.y<700,'موبایل: ستونِ پرشده در دید می‌آید');}
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,3).join(' | '));
 await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
