// فعال‌سازی دستگاه مدیر سازمان و نسخهٔ آزمایشی (1.53.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 // سازمان آزمایشی روی همین دستگاه (بدون تغییر فضای ذخیره): ORG_ID و ورودی fbo.list
 const setOrg=lic=>pg.evaluate(L=>{window.ORG_ID='acme';const a=orgList().filter(x=>x.id!=='acme');a.push({id:'acme',name:'سازمان آزمون',db:{kind:'local'},status:'active',dev:'11111111-2222-3333-4444-555555555555',tok:'tok',lic:L});orgSave(a);},lic);
 ok(await pg.evaluate(()=>licState())==='full','main organization: no limits');
 await setOrg({act:false,dev:{admin:true,act:false}});
 ok(await pg.evaluate(()=>licState())==='demo','organization without an activated admin device ⇒ demo');
 const before=await pg.evaluate(()=>({roles:licCount('roles'),forms:licCount('forms'),procs:licCount('processes')}));console.log(JSON.stringify(before));
 // نقش‌ها تا ۱۰
 const R=await pg.evaluate(()=>{const a=DB.get('roles',[]);while(a.length<10)a.push({id:uid(),name:'نقش '+a.length,perms:[]});DB.set('roles',a);
   const ok10=licGuard('roles');document.querySelectorAll('dialog').forEach(d=>d.close&&d.close());return {n:licCount('roles'),ok10};});
 ok(R.n===10&&R.ok10===false,'demo: the 11th role is refused');
 ok(await pg.evaluate(()=>{licGuard('roles');const d=[...document.querySelectorAll('dialog[open]')].pop();const t=d?d.textContent:'';const a=d&&d.querySelector('a.lic-go');d&&d.close();return /سیستم فعال نیست و شما از نسخهٔ آزمایشی استفاده می‌کنید/.test(t)&&a&&a.getAttribute('href')==='#/activate';}),'message «system not active, demo version» with a link to the activation page');
 // فرایند: صفحهٔ مدل‌ها و دکمهٔ مدل تازه
 await pg.evaluate(()=>{DB.set('processes',[{id:'p1',name:'یک',status:'draft',version:0,nodes:[{id:'Start_1',type:'start'},{id:'End_1',type:'end'}],edges:[]}]);location.hash='#/process';});await pg.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>/مدل فرایند جدید/.test(b.textContent)),null,{timeout:20000});
 await pg.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/مدل فرایند جدید/.test(b.textContent)).click());await pg.waitForTimeout(300);await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();const r=!!d&&/نسخهٔ آزمایشی/.test(d.textContent)&&!/مدل فرایند جدید/.test(d.textContent);d&&d.close();return r;}),'demo: second process is refused (no «new process» form opens)');
 // سیستم اطلاعاتی
 const S=await pg.evaluate(async()=>{DB.set('syscustom',[{id:'s1',name:'سیستم یک'}]);sysLoadCustom();let err='';try{await installSystem(INFO_SYSTEMS.find(x=>x.id==='art'));}catch(e){err=e.message;}document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   const n0=DB.get('syscustom',[]).length;sysEdit(null,()=>{});const opened=[...document.querySelectorAll('dialog[open]')].map(d=>d.textContent).join('|');document.querySelectorAll('dialog[open]').forEach(d=>d.close());return {err,opened,n0,forms:DB.get('forms',[]).some(f=>/هنرمند/.test(f.title||''))};});
 ok(/آزمایشی/.test(S.err)&&!S.forms,'demo: installing a second information system is refused');
 ok(/نسخهٔ آزمایشی/.test(S.opened)&&!/نام سیستم/.test(S.opened),'demo: creating a second custom system is refused');
 // فرم‌ها و گزارش‌ها
 const F=await pg.evaluate(()=>{const fs=Store.forms;while(fs.filter(f=>!f.hidden).length<10)fs.push({id:uid(),title:'ف',fields:[{id:'a',label:'a',type:'text'}]});Store.forms=fs;const a=licGuard('forms');
   const rs=DB.get('reports',[]);while(rs.length<10)rs.push({id:uid(),title:'گ'});DB.set('reports',rs);const b=licGuard('reports');document.querySelectorAll('dialog[open]').forEach(d=>d.close());return {a,b,nf:licCount('forms'),nr:licCount('reports')};});
 ok(F.a===false&&F.b===false&&F.nf===10&&F.nr===10,'demo: limits of 10 forms and 10 reports');
 // نشان منو
 await pg.evaluate(()=>{buildDrawer();});
 ok(await pg.evaluate(()=>{const c=document.querySelector('.lic-chip');return !!c&&/آزمایشی/.test(c.textContent)&&c.getAttribute('href')==='#/activate';}),'main menu shows a «demo version» chip linking to activation');
 // صفحهٔ فعال‌سازی
 await pg.evaluate(()=>{window.__rpc=[];dirRpc=async(fn,a)=>{__rpc.push([fn,a]);if(fn==='fb_org_activate_dev')return a.k.replace(/-/g,'').toUpperCase()==='AAAABBBBCCCCDDDD'?{ok:true,lic:{act:true,dev:{admin:true,act:true}}}:{error:'badkey'};if(fn==='fb_org_lic_dev')return orgCur().lic;return null;};location.hash='#/activate';});await pg.waitForSelector('.lic-dev',{timeout:20000});
 let A=await pg.evaluate(()=>({dev:document.querySelector('.lic-dev')?.textContent,key:!!document.querySelector('.lic-key'),lim:document.querySelectorAll('.lic-lim tr').length,full:document.querySelectorAll('.lic-lim tr.lic-full').length,txt:document.querySelector('#app main')?.textContent||''}));
 ok(A.dev==='11111111-2222-3333-4444-555555555555'&&A.key&&/آزمایشی/.test(A.txt),'activation page: device ID, status and key field (admin device)');
 ok(A.lim===7&&A.full>=4,'activation page lists the demo limits (reached ones highlighted)');
 await pg.screenshot({path:SHOTS+'/license.png'});
 await pg.fill('.lic-key','1234-1234-1234-1234');await pg.click('.lic-act');await pg.waitForFunction(()=>/درست نیست/.test(document.querySelector('#app main .err')?.textContent||''),null,{timeout:10000}).catch(()=>{});
 ok(/درست نیست/.test(await pg.textContent('#app main .err'))&&await pg.evaluate(()=>licState())==='demo','wrong key is rejected');
 await pg.fill('.lic-key','aaaa-bbbb-cccc-dddd');await pg.click('.lic-act');await pg.waitForFunction(()=>licState()==='full',null,{timeout:10000}).catch(()=>{});
 ok(await pg.evaluate(()=>licState())==='full'&&await pg.evaluate(()=>__rpc.some(x=>x[0]==='fb_org_activate_dev'&&x[1].d==='11111111-2222-3333-4444-555555555555')),'correct key activates the admin device; limits lifted for it');
 ok(await pg.evaluate(()=>licGuard('forms')&&licGuard('processes')&&licGuard('roles')&&!document.querySelector('.lic-chip')),'activated admin device: no limits, no chip');
 // دستگاه دیگر در سازمان فعال
 await setOrg({act:true,dev:{admin:false,act:false}});
 const U=await pg.evaluate(()=>{const s=licState(),f=licGuard('forms'),r=licGuard('roles');const d=[...document.querySelectorAll('dialog[open]')].pop();const t=d?d.textContent:'';document.querySelectorAll('dialog[open]').forEach(x=>x.close());return {s,f,r,t};});
 ok(U.s==='use'&&U.f===false&&U.r===true&&/فقط برای استفاده/.test(U.t),'other devices of an activated organization: use only (no design)');
 await pg.evaluate(()=>{location.hash='#/builder/new';});await pg.waitForFunction(()=>/امکان طراحی/.test(document.querySelector('#app main')?.textContent||''),null,{timeout:10000}).catch(()=>{});
 ok(/امکان طراحی/.test(await pg.textContent('#app main')),'design pages are closed on a use-only device');
 await pg.evaluate(()=>{location.hash='#/process';});await pg.waitForFunction(()=>/مدل‌های فرایند/.test(document.body.textContent),null,{timeout:10000}).catch(()=>{});
 ok(await pg.locator('text=مدل‌های فرایند').count()>0,'non-design pages stay open');
 // مدیر کل در سازمان اصلی: ستون فعال‌سازی
 const SC=await pg.evaluate(async()=>{window.ORG_ID='';dirClaims=()=>({app_metadata:{fb_super:true}});
   dirRpc=async(fn,a)=>{__rpc.push([fn,a]);if(fn==='fb_lic_key')return 'ABCD-1234-EF56-7890';return null;};
   const host=document.createElement('div');document.body.append(host);let n=0;host.append(licDevCell({id:'d1',name:'دستگاه مدیر',admin:true},()=>{n++;}));
   const cb=host.querySelector('input.lic-on');cb.checked=true;cb.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,50));
   host.querySelector('.lic-getkey').click();await new Promise(r=>setTimeout(r,50));const d=[...document.querySelectorAll('dialog[open]')].pop();
   const other=document.createElement('div');window.ORG_ID='acme';other.append(licDevCell({id:'d2',admin:true,activated_at:'x'}));
   return {set:__rpc.find(x=>x[0]==='fb_lic_set'),key:d&&d.querySelector('.lic-keyshow')?.textContent,n,elsewhere:other.textContent,cb:!!other.querySelector('input')};});
 console.log(JSON.stringify(SC));
 ok(SC.set&&SC.set[1].x==='d1'&&SC.set[1].on_===true&&SC.n===1,'super admin in the main organization activates an admin device directly');
 ok(SC.key==='ABCD-1234-EF56-7890','super admin can show the activation key of a device');
 ok(!SC.cb&&/فعال‌شده/.test(SC.elsewhere),'outside the main organization only the status is shown (no activation controls)');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
