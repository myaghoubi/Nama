// صفحهٔ ورود (پوستهٔ پیش‌فرض از 1.85.0 فقط فرم، بدون معرفی کنار آن) و صفحهٔ «دربارهٔ برنامه»
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const errs=[];
 for(const [w,hh] of [[1366,820],[390,800]]){
  const pg=await (await b.newContext({viewport:{width:w,height:hh}})).newPage();pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
  await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('users',[{id:'u1',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,hash:'x',salt:'y'}]);DB.set('auth',{on:true});});
  await pg.reload();await pg.waitForSelector('.login input[autocomplete=username]');await pg.waitForTimeout(300);
  const L=await pg.evaluate(()=>{const f=document.querySelector('.login'),r=f.getBoundingClientRect();
    return {promo:!!document.querySelector('.login-promo, .lsk-promo, .feat'),only:!!document.querySelector('.login-wrap.login-only'),mid:Math.abs((r.left+r.right)/2-document.documentElement.clientWidth/2)<4,c:[(r.left+r.right)/2,document.documentElement.clientWidth]};});
  ok(L.only&&!L.promo,`default login skin: only the login form, no introduction beside it (${w}px)`);
  ok(L.mid,'login form centred '+JSON.stringify(L.c));
  if(w>1000){
   await pg.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/about';route();});await pg.waitForSelector('.about-feats');
   const A=await pg.evaluate(()=>({n:document.querySelectorAll('.about-feats .feat').length,t:document.querySelector('.bar h1').textContent,libs:document.querySelectorAll('.about-libs li').length,steps:document.querySelectorAll('.about-steps li').length}));
   ok(A.n===12&&A.t==='دربارهٔ برنامه'&&A.libs>=6&&A.steps===4,'about page: all features, getting-started steps and open-source credits');
  }
 }
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
