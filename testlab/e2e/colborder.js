// 1.117.2: نسبت عرض و نام ستون روی خط بالای کادر ستون در طراح صفحهٔ پورتال
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:1000}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));const shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png'}):null;
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{DB.set('portal',[{id:'p1',title:'خانه',home:true,blocks:[{id:'a',t:'text',text:'یک\nدو\nسه'},{id:'c',t:'text',text:'کوتاه'}],layout:[
   {t:'row',cols:[{w:6,nid:'n1',nm:'فهرست کناری',items:[{t:'f',id:'a'}]},{w:6,nid:'n2',ref:{seq:['p1:n1','self']},items:[{t:'f',id:'c'}]}]},
   {t:'row',cols:[{w:3,items:[]},{w:3,nid:'n3',nm:'نامی بسیار بلند برای یک ستون باریک در صفحه',items:[]},{w:3,items:[]},{w:3,items:[]}]}]}]);location.hash='#/portal';});await pg.waitForTimeout(900);
 await pg.evaluate(()=>portalDesigner(portalPages()[0]));await pg.waitForTimeout(900);
 const chk=async m=>{const R=await pg.$$eval('.fd-canvas .fd-row>.fl-col',a=>a.map(c=>{const r=s=>{const x=c.querySelector(':scope>'+s).getBoundingClientRect();return {t:x.top,m:x.top+x.height/2,l:x.left,r:x.right};};
     const z=r('.fd-zone'),w=r('.fd-wb'),n=r('.fd-colnm'),h=r('.fd-resize-i');return {w:Math.abs(w.m-z.t),n:Math.abs(n.m-z.t),hit:n.r>w.l+.5&&w.r>n.l+.5,inn:n.l>=z.l&&n.r<=z.r+1,h:Math.abs(h.m-(z.t+c.querySelector(':scope>.fd-zone').getBoundingClientRect().height/2))};}));
   ok(R.length===6&&R.every(x=>x.w<=1.5&&x.n<=1.5&&!x.hit&&x.inn&&x.h<=1),m+': نسبت عرض و نام روی خط کادر، بی‌تداخل '+JSON.stringify(R.find(x=>x.w>1.5||x.n>1.5||x.hit||!x.inn||x.h>1)||''));};
 await chk('دسکتاپ');await shot('cb-d');
 await pg.locator('.fd-colnm').first().click();await pg.waitForSelector('.pg-it-nm');ok(await pg.inputValue('.pg-it-nm')==='فهرست کناری','کلیک روی نام، پنجرهٔ نام و ارجاع را باز می‌کند');
 await pg.fill('.pg-it-nm','منو');await pg.click('.pg-it-ok');await pg.waitForTimeout(300);ok(/منو/.test(await pg.locator('.fd-colnm').first().textContent()),'نام تازه روی خط کادر');
 await pg.click('.fd-bpsw [data-bp=m]');await pg.waitForTimeout(300);await chk('اندازهٔ موبایل');
 await pg.setViewportSize({width:390,height:800});await pg.waitForTimeout(300);await chk('صفحهٔ گوشی');await pg.locator('.fd-colnm').first().scrollIntoViewIfNeeded();await shot('cb-m');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,2).join(' | '));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
