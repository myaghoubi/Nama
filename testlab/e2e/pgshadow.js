// 1.122.0: سایهٔ محتواها و شفاف شدن لایه‌های درونی وقتی رنگ زمینه تعیین شود
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 const pg=await ctx.newPage(),errs=[],J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png',fullPage:true}):null;pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await J(()=>{DB.set('auth',{on:false});});await pg.reload();await W(600);
 await J(()=>{Store.forms=[{id:'f1',title:'درخواست',fields:[{id:'a',type:'text',label:'عنوان'}],createdAt:1}];setRecords('f1',[{id:'r1',createdAt:1e12,data:{a:'یک'}},{id:'r2',createdAt:2e12,data:{a:'دو'}}]);
   DB.set('portal',[{id:'p1',title:'خانه',home:true,blocks:[{id:'t',t:'text',text:'متن'},{id:'fm',t:'form',formId:'f1',view:'embed',st:{bg:'#fde68a',pad:12,rad:14,sh:{d:'br',s:30}}},{id:'rc',t:'recs',formId:'f1',limit:5,st:{bg:'#bbf7d0',pad:10}},{id:'rh',t:'rich',html:'<p><span style="background-color:#ff0000">هایلایت</span></p>',st:{bg:'#ddd6fe'}},{id:'nb',t:'navbar',look:'primary',items:[{label:'گروه',kind:'none',children:[{label:'زیر',kind:'page',pageId:'p1'}]}],st:{bg:'#111827'}},{id:'fx',t:'form',formId:'f1',view:'embed'}],
     layout:[{t:'f',id:'nb'},{t:'row',cols:[{w:6,items:[{t:'f',id:'fm'}],st:{bg:'#e2e8f0',pad:8,rad:8}},{w:6,items:[{t:'f',id:'rc'},{t:'f',id:'fx'}],st:{bg:'#fecaca',pad:8}}]},{t:'f',id:'rh'},{t:'f',id:'t'}]}]);location.hash='#/site';});await W(900);await shot('shadow');
 const bg=s=>pg.$eval(s,e=>getComputedStyle(e).backgroundColor),T='rgba(0, 0, 0, 0)';
 // همهٔ لایه‌های درون یک محتوا
 const opaque=id=>J(id=>[...document.querySelectorAll(`.pg-blk[data-b="${id}"] *`)].filter(e=>getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)').map(e=>e.tagName+'.'+(e.className.baseVal??e.className)),id);
 let o=await opaque('fm');ok(o.every(x=>/^(BUTTON|INPUT|TEXTAREA)|pg-bgl/.test(x))&&o.some(x=>/pg-bgl/.test(x)),'فرم: فقط لایهٔ زمینه و کنترل‌ها رنگ دارند '+o.join(' | '));
 o=await opaque('rc');ok(o.length===1&&/pg-bgl/.test(o[0]),'رکوردها: کارت‌های درونی شفاف '+o.join(' | '));ok(await bg('.pg-blk[data-b=rc]>.pg-bgl')==='rgb(187, 247, 208)','لایهٔ زیرین رنگ خودش را دارد');
 ok(await bg('.pg-blk[data-b=rh] span')==='rgb(255, 0, 0)','رنگ خود متن می‌ماند');ok(await bg('.pg-blk[data-b=nb] .pg-navbar')===T&&await bg('.pg-blk[data-b=nb] .pg-nb-sub')!==T,'نوار پیمایش شفاف؛ زیرمنو کدر');
 ok(await bg('.pg-blk[data-b=fx] .pg-embed-box')===T,'محتوای بی‌تنظیم درون ستون رنگی، زمینهٔ ستون را نشان می‌دهد (1.151.0)');
 await J(()=>{const a=portalPages();a[0].layout[1].cols[1].st.keep=true;portalSave(a);route();});await W(500);ok(await bg('.pg-blk[data-b=fx] .pg-embed-box')!==T,'با «لایه‌های درونی شفاف نشوند» رنگ خودش می‌ماند');
 const sh=await pg.$eval('.pg-blk[data-b=fm]',e=>getComputedStyle(e).boxShadow);ok(/12px 12px 30px/.test(sh),'سایه پایین راست '+sh);ok(await pg.$eval('.pg-gc:has(.pg-sh)',e=>getComputedStyle(e).overflow)==='visible','سایه در لبهٔ ستون بریده نمی‌شود');
 await pg.click('.pg-nb-car');await W(200);const sub=await pg.locator('.pg-nb-sub').first().boundingBox();await shot('subm');ok(await J(([x,y])=>!!document.elementFromPoint(x,y).closest('.pg-nb-sub'),[sub.x+sub.width/2,sub.y+sub.height-8]),'زیرمنوی نوارِ رنگی بریده نمی‌شود');
 // پنجره
 await J(()=>portalDesigner(portalPages()[0],[]));await W(500);const i=await pg.$$eval('.fd-blk',a=>a.findIndex(x=>[...x.querySelectorAll(':scope textarea')].some(t=>t.value==='متن')&&!x.querySelector('.fd-blk')));
 await pg.locator('.fd-blk').nth(i).locator('.fd-style').first().click();await pg.waitForSelector('.pg-bg-shd');ok(!await pg.isVisible('.pg-bg-shs')&&await pg.locator('.pg-bg-shd option').count()===10,'جهت سایه؛ اندازه و رنگ پس از انتخاب جهت');
 await pg.selectOption('.pg-bg-shd','t');ok(await pg.isVisible('.pg-bg-shs'),'اندازه دیده می‌شود');await pg.$eval('.pg-bg-shs',e=>{e.value=40;e.dispatchEvent(new Event('input'));});await pg.fill('.pg-bg-shc','#1d4ed8');
 ok(/-16px 40px/.test(await pg.$eval('.pg-bg-pvcol',e=>getComputedStyle(e).boxShadow)),'پیش‌نمایش زنده');if(process.env.SHOT){await pg.locator('.pg-bg-shd').scrollIntoViewIfNeeded();await shot('shdlg');}
 await pg.click('.pg-bg-ok');await W(300);ok(await J(()=>JSON.stringify(portalPages()[0].blocks.find(x=>x.id==='t').st.sh))==='{"d":"t","s":40,"c":"#1d4ed8"}','ذخیره');
 ok(await J(()=>pgShCss({d:'x',s:9})===''&&pgShCss({d:'b',s:9,c:'red;'}).includes('#000000')),'مقدار نامعتبر بی‌اثر');
 // کارت اطلاعاتی
 await J(()=>{DB.set('cards',[{id:'c1',name:'ک',src:{type:'form',id:'f1'},w:'md',items:[{id:'i',type:'val',fid:'a'}],layout:[{t:'panel',title:'پ',items:[{t:'f',id:'i'}]}],st:{bg:'#bae6fd',sh:{d:'c',s:20}},createdAt:1}]);const P=portalPages();P[0].blocks.find(x=>x.id==='rc').cardId='c1';delete P[0].blocks.find(x=>x.id==='rc').st;portalSave(P);viewPortalHome('');});await W(700);
 ok(await bg('.dcard .fl-panel')===T&&await bg('.dcard')===T&&await bg('.dcard>.pg-bgl')==='rgb(186, 230, 253)'&&/0px 0px 20px/.test(await pg.$eval('.dcard',e=>getComputedStyle(e).boxShadow)),'کارت اطلاعاتی: پنل درونی شفاف و سایهٔ دورتادور');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
