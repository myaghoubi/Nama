// اصلاحات 1.04.2: متن «null» بالای صفحه‌ها، نام دامنهٔ یکسان در سیستم‌های مختلف، کادر جستجو هم‌رنگ تم، جستجوی همهٔ پرونده‌ها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();
 const pg=await (await b.newContext({viewport:{width:1100,height:800},colorScheme:'dark'})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});});
 await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 const nul=[];for(const hs of ['#/','#/forms','#/domains','#/logs','#/cases/all','#/builder/new','#/settings']){await pg.evaluate(x=>{location.hash=x;},hs);await pg.waitForTimeout(250);
   if(await pg.evaluate(()=>[...document.querySelectorAll('#app *')].some(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()==='null'))))nul.push(hs);}
 ok(!nul.length,'no stray «null» text on pages '+nul.join(' '));
 // دامنهٔ هم‌نام
 await pg.evaluate(()=>{DB.set('syscustom',[{id:'s1',name:'سیستم الف'},{id:'s2',name:'سیستم ب'}]);sysLoadCustom();});
 await pg.evaluate(()=>{location.hash='#/domains';});await pg.waitForTimeout(200);
 // از 1.67.0 دکمهٔ «حذف جمعی» هم روی نوار پایین است؛ باید مشخصاً دکمهٔ ایجاد (primary) زده شود نه danger
 const mk=async(name,sysName)=>{await pg.evaluate(()=>{(document.querySelector('.fbar .btn.primary, .fab')||document.querySelector('.fbar .btn')).click();});await pg.waitForSelector('dialog[open]');
   await pg.fill('dialog[open] input[type=text] >> nth=0',name);
   if(sysName)await pg.selectOption('dialog[open] select >> nth=0',{label:sysName}).catch(async()=>{const o=await pg.evaluate(()=>[...document.querySelector('dialog[open] select').options].map(x=>x.textContent));console.log('opts',o);});
   await pg.click('dialog[open] .dlg-foot .btn.primary');await pg.waitForTimeout(300);
   const open=await pg.evaluate(()=>!!document.querySelector('dialog[open]'));if(open)await pg.evaluate(()=>document.querySelector('dialog[open]').close());return !open;};
 const names=['سیستم الف','سیستم ب'];
 const a=await mk('وضعیت',names[0]),bb=await mk('وضعیت',names[1]),c=await mk('وضعیت',names[0]);
 ok(a&&bb&&!c&&await pg.evaluate(()=>getDomains().filter(d=>d.name==='وضعیت').length===2),'same domain name allowed in two systems, rejected twice in one system');
 // جستجو هم‌رنگ تم
 for(const hs of ['#/logs']){await pg.evaluate(x=>{location.hash=x;},hs);await pg.waitForTimeout(300);
   const st=await pg.evaluate(()=>{const s=document.querySelector('main input[type=search]'),b=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),cs=getComputedStyle(s);return {bg:cs.backgroundColor,col:cs.color,radius:cs.borderRadius,ref:getComputedStyle(document.querySelector('main select, main input[type=text]')||document.body).backgroundColor};});
   ok(st.bg===st.ref&&st.radius==='10px','search box follows the theme on '+hs+' '+JSON.stringify(st));}
 const dId=await pg.evaluate(()=>getDomains()[0].id);await pg.evaluate(x=>{location.hash='#/domains/'+x;},dId);await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>{const s=document.querySelector('main input[type=search]');return !!s&&getComputedStyle(s).borderRadius==='10px'&&getComputedStyle(s).backgroundColor!=='rgb(255, 255, 255)';}),'domain values search box follows the dark theme');
 // جستجوی همهٔ پرونده‌ها
 await pg.evaluate(()=>{installSample();const ps=DB.get('processes',[]).filter(p=>p.status==='active');const u={id:'u1',name:'مریم'};
   for(let i=0;i<3;i++)try{startCase(ps[i%ps.length],u);}catch(e){console.log(e);}location.hash='#/cases/all';});
 await pg.waitForSelector('.case-q input');
 const s0=await pg.evaluate(()=>document.querySelectorAll('main .card').length);
 const pn=await pg.evaluate(()=>casesAll()[0].processName);
 await pg.fill('.case-q input',pn.split(' ').slice(-1)[0]);await pg.waitForTimeout(150);
 const s1=await pg.evaluate(()=>({n:document.querySelectorAll('main .card').length,t:document.querySelector('.case-q span').textContent}));
 await pg.fill('.case-q input','zzzz');const s2=await pg.evaluate(()=>/پیدا نشد/.test(document.querySelector('main').textContent));
 ok(s0>=1&&s1.n>=1&&s1.n<=s0&&/از/.test(s1.t)&&s2,`all-cases search filters the list (${s0} → ${s1.n}; ${s1.t})`);
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
