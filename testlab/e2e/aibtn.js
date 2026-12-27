// 1.120.1: دکمهٔ دستیار هوشمند پس از فعال شدن مدل پنهان نمی‌شود (مدیر کل سامانه، مدیر با سطح «بدون دسترسی»)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),errs=[];const cx=await b.newContext({viewport:{width:1100,height:800}});await cx.route('**/fonts.googleapis.com/**',r=>r.abort());await cx.route('**/rest/v1/**',r=>r.abort());await cx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>KV_READY);
 const as=async(u,roles,prov,lv)=>{await pg.evaluate(([u,roles,prov,lv])=>{DB.set('roles',roles);DB.set('users',[{id:'u1',name:'ع',username:'a',hash:'x',active:true,...u}]);setSession('u1',true);
   localStorage.removeItem('fbx.ai');if(prov){const c=aiCfg();c.providers=[{id:'m',kind:'compat',base:'https://a.ir/v1',model:'x',relay:true}];c.active='m';if(lv)[1,2,3].forEach(n=>{c.levels[n].on=false;});aiSave(c);}location.hash='#/x'+Math.random();},[u,roles,prov,lv]);await pg.waitForTimeout(500);return pg.locator('#ai-btn').count();};
 const adm=ai=>[{id:'r1',name:'مدیر',perms:['forms','records','reports','process','users','settings'],...(ai!=null?{ops:{forms:4,ai}}:{})}],usr=ai=>[{id:'r1',name:'مدیر',perms:['records'],ops:{forms:2,ai}}];
 ok(await as({sysSuper:true,supabase:true,roles:['مدیر کل سامانه']},adm(),false)===1&&await as({sysSuper:true,supabase:true,roles:['مدیر کل سامانه']},adm(),true)===1&&await pg.evaluate(()=>aiMaxLevel())===3,'مدیر کل سامانه: دکمه پس از افزودن مدل می‌ماند، سطح ۳');
 ok(await as({roles:['مدیر']},adm(),true)===1,'مدیر سازمان با نقش بدون تنظیم سطح');
 ok(await as({roles:['مدیر']},adm(0),true)===1,'مدیری که سطحش «بدون دسترسی» است دکمه را می‌بیند');
 await pg.click('#ai-btn');await pg.waitForTimeout(300);ok(/بدون دسترسی/.test(await pg.textContent('.ai-empty'))&&await pg.locator('.ai-empty a[href="#/racl"]').count()===1,'علت و پیوند دسترسی نقش‌ها');
 await as({roles:['مدیر']},adm(3),true,true);ok(/خاموش/.test(await pg.evaluate(()=>{aiRender(true);return document.querySelector('.ai-empty').textContent;})),'همهٔ سطح‌ها خاموش');
 ok(await as({roles:['مدیر']},usr(0),true)===0&&await as({roles:['مدیر']},usr(1),true)===1,'کاربر عادی فقط با سطح مجاز');
 ok(!errs.length,'بدون خطای صفحه '+errs.join(' | '));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
