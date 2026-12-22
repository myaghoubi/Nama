// تاریخچهٔ تغییرات (1.38.0): بدون متن درخواست، فقط ۱۰ نسخهٔ آخر در برنامه، فایل متنی کامل برای دریافت
// @node-only (فایل‌های منتشرشده و دریافت فایل را از دیسک می‌خواند)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
 const recent=JSON.parse(rd('changelog.json')),vj=JSON.parse(rd('version.json')),txt=rd('changelog.txt');
 ok(recent.length===10&&recent.every(e=>!('request' in e)&&Array.isArray(e.notes)&&e.notes.length),'changelog.json has only the last 10 versions, without request text');
 ok(vj.changelog.length===1&&!('request' in vj.changelog[0])&&vj.version===recent[0].version,'version.json keeps only the latest version');
 const nVer=(txt.match(/^نسخهٔ [۰-۹.]+ — /gm)||[]).length;
 ok(nVer>100&&!/درخواست: «/.test(txt)&&txt.includes('نسخهٔ ۰.')&&txt.includes(recent[0].notes[0]),'changelog.txt holds every version ('+nVer+') with full notes and no request');
 ok(recent.slice(0,4).every(e=>e.notes.length>=3),'recent versions have detailed notes');
 await pg.evaluate(()=>{location.hash='#/update';});await pg.waitForSelector('.cl',{timeout:30000});await pg.waitForTimeout(500);
 ok(await pg.locator('.cl').count()===10,'update page lists the last 10 versions');
 ok(!/درخواست: «/.test(await pg.textContent('#app')),'no request text on the update page');
 const a=pg.locator('.cl-more a[download]');ok(await a.count()===1&&await pg.evaluate(()=>{const l=[...document.querySelectorAll('.cl')].pop(),m=document.querySelector('.cl-more');return !!(l.compareDocumentPosition(m)&Node.DOCUMENT_POSITION_FOLLOWING);}),'download link for the full history at the end of the list');
 const [dl]=await Promise.all([pg.waitForEvent('download'),a.click()]);const p=await dl.path();const body=fs.readFileSync(p,'utf8');
 ok(dl.suggestedFilename()==='changelog.txt'&&body===txt,'downloaded text file contains the full history');
 // دستیار: جستجو در همهٔ نسخه‌ها
 const ai=await pg.evaluate(async()=>{const cl=await aiChangelog();return {n:cl.length,old:cl.some(x=>x.version.startsWith('0.')),req:cl.some(x=>'request' in x)};});
 ok(ai.n===nVer&&ai.old&&!ai.req,'assistant changelog tool reads every version from the text file');
 await pg.screenshot({path:SHOTS+'/changelog.png',fullPage:true});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
