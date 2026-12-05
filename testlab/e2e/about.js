// صفحهٔ ورود با معرفی برنامه و صفحهٔ «دربارهٔ برنامه»
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const errs=[];
 for(const [w,hh] of [[1366,820],[390,800]]){
  const pg=await (await b.newContext({viewport:{width:w,height:hh}})).newPage();pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
  await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('users',[{id:'u1',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,hash:'x',salt:'y'}]);DB.set('auth',{on:true});});
  await pg.reload();await pg.waitForSelector('.login-promo');
  const L=await pg.evaluate(()=>{const p=document.querySelector('.login-promo'),f=document.querySelector('.login input[autocomplete=username]');const pr=p.getBoundingClientRect(),fr=f.getBoundingClientRect();
    return {feats:p.querySelectorAll('.feat').length,h:p.querySelector('h2').textContent,side:pr.right<fr.left||pr.left>fr.right,below:pr.top>fr.bottom};});
  ok(L.feats===6&&/بدون کدنویسی/.test(L.h),`login page shows the product introduction (${w}px)`);
  ok(w>1000?L.side:L.below,w>1000?'desktop: introduction beside the login form':'mobile: login form first, introduction below');
  if(w>1000){
   await pg.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/about';route();});await pg.waitForSelector('.about-feats');
   const A=await pg.evaluate(()=>({n:document.querySelectorAll('.about-feats .feat').length,t:document.querySelector('.bar h1').textContent,libs:document.querySelectorAll('.about-libs li').length,steps:document.querySelectorAll('.about-steps li').length}));
   ok(A.n===12&&A.t==='دربارهٔ برنامه'&&A.libs>=6&&A.steps===4,'about page: all features, getting-started steps and open-source credits');
  }
 }
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
