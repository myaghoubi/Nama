const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(400);
await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='res');DEMO_QUIET=true;await installSystem(sy);await demoInstall(sy,()=>{});});
const routes=await pg.evaluate(()=>MENU.map(m=>m[3]).concat(['#/users/roles','#/cases/mine','#/records/'+Store.forms[0].id]));let bad=[];
for(const r of routes){await pg.evaluate(x=>location.hash=x,r);await pg.waitForTimeout(700);const t=await pg.evaluate(()=>document.querySelector('#app').innerText);if(/خطایی رخ داد/.test(t))bad.push(r+': '+t.slice(0,120));}
console.log(routes.length,'routes; bad:',bad,'errs',errs);console.log((bad.length||errs.length?'FAIL':'PASS')+' all menu pages open without errors');if(bad.length||errs.length)process.exitCode=1;await b.close();app.close();})();
