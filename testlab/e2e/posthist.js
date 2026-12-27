// سابقهٔ انتصاب کاربران در «مدیریت و سوابق» (1.154.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),cx=await b.newContext({viewport:{width:1500,height:1000},serviceWorkers:'block'}),pg=await cx.newPage(),errs=[];pg.setDefaultTimeout(12000);pg.on('pageerror',e=>errs.push(String(e.stack||e)));pg.on('dialog',d=>d.accept());await cx.route(/googleapis|supabase/,r=>r.abort());
 const J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),rd=()=>pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.goto(`http://localhost:${app.address().port}/`);await rd();
 await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});DB.set('domains',[{id:'d',name:'واحد',org:true,items:[{key:'1',value:'آموزش'},{key:'2',value:'مالی'}]}]);DB.set('roles',[{id:'r1',name:'مدیر',perms:[]},{id:'r2',name:'کارشناس',perms:[]},{id:'ra',name:'مدیر کل',perms:PERMS.map(p=>p[0])}]);
  DB.set('users',[{id:'a',name:'علی',username:'ali',active:true,roles:['مدیر'],units:['d:1'],posts:[{role:'مدیر',unit:'d:1'}]},{id:'z',name:'رئیس',username:'z',active:true,roles:['مدیر کل'],hash:'h'}]);const R=Store.records;delete R.__phist;Store.records=R;});await pg.reload();await rd();await W(300);
 const last=()=>J(()=>phRows().map(r=>({...r.data}))),n=async()=>(await last()).length;
 ok(await J(()=>orgUnits().length)===2,'units ready');
 // صفحهٔ «نقش کاربر در جایگاه»
 await J(()=>{location.hash='#/users/uposts';});await W(500);await pg.selectOption('[data-k=user]','a');await pg.selectOption('[data-k=role]','کارشناس');await pg.selectOption('[data-k=unit]','d:2');await pg.click('.up-save');await W(300);
 let L=await last();ok(L.length===1&&L[0].act==='add'&&L[0].role==='کارشناس'&&/مالی/.test(L[0].ul)&&L[0].un==='علی','new appointment recorded',L);
 await J(()=>{const u=DB.get('users',[]).find(x=>x.id==='a');upsert('users',userSetPosts(u,[{role:'مدیر',unit:'d:2'},{role:'کارشناس',unit:'d:2'}]));});L=await last();ok(L.length===2&&L[1].act==='chg'&&L[1].role==='مدیر'&&L[1].unit==='d:2'&&L[1].pu==='d:1'&&/آموزش/.test(L[1].pul),'moving a role to another position is one change',L);
 await J(()=>{const u=DB.get('users',[]).find(x=>x.id==='a');upsert('users',{...u,phone:'09',lastLogin:1});});ok(await n()===2,'other user edits are not recorded');
 // انجام‌دهنده
 await J(()=>{const o=currentUser;window.currentUser=()=>DB.get('users',[]).find(x=>x.id==='z');const u=DB.get('users',[]).find(x=>x.id==='a');upsert('users',userSetPosts(u,[{role:'مدیر',unit:'d:2'}]));window.currentUser=o;});L=await last();ok(L.length===3&&L[2].act==='del'&&L[2].byN==='رئیس','removal with who did it',L[2]);
 // تغییر نام نقش و حذف واحد و کاربر
 await J(()=>{location.hash='#/users/roles';});await W(600);
 await J(()=>{const nm='سرپرست';postHistRename({role:nm,pr:'مدیر'},()=>DB.set('users',DB.get('users',[]).map(u=>({...u,roles:u.roles.map(x=>x==='مدیر'?nm:x),...(u.posts?{posts:u.posts.map(p=>p.role==='مدیر'?{...p,role:nm}:p)}:{})}))));DB.set('roles',DB.get('roles',[]).map(r=>r.name==='مدیر'?{...r,name:nm}:r));});
 L=await last();ok(L.length===4&&L[3].act==='ren'&&L[3].pr==='مدیر','renaming a role is not an appointment change',L[3]);
 let T=await J(()=>phTerms());let m=T.filter(t=>t.u==='a'&&!t.to);ok(m.length===1&&m[0].role==='سرپرست'&&m[0].from&&T.some(t=>t.role==='سرپرست'&&!t.from&&t.to)&&T.some(t=>t.role==='کارشناس'&&t.from&&t.to)&&T.some(t=>t.u==='z'&&!t.from&&!t.to),'periods: current, ended, and unknown start; follow the new role name',T);
 await J(()=>{DB.set('domains',DB.get('domains',[]).map(d=>({...d,items:d.items.filter(i=>i.key!=='2')})));DB.set('users',DB.get('users',[]).map(u=>(u.units||[]).includes('d:2')?{...u,units:[]}:u));});L=await last();ok(L.length===5&&L[4].act==='chg'&&L[4].unit===''&&L[4].why==='حذف واحد سازمانی'&&/مالی/.test(L[4].pul),'deleting a unit: reason and old label kept',L[4]);
 await J(()=>{delApply(delPlan('users',['a'],true));});L=await last();ok(L.length===6&&L[5].act==='del'&&L[5].why==='حذف کاربر'&&L[5].un==='علی','deleting a user keeps the history',L[5]);
 // حافظهٔ موقت و سرور
 await J(()=>{memBegin();DB.set('users',[...DB.get('users',[]),{id:'c',name:'مینا',username:'mina',active:true,roles:['کارشناس']}]);memAbort();});ok(await n()===6,'an aborted bulk save records nothing');
 await J(()=>{memBegin();DB.set('users',[...DB.get('users',[]),{id:'c',name:'مینا',username:'mina',active:true,roles:['کارشناس']}]);memFlush();});L=await last();ok(L.length===7&&L[6].u==='c'&&L[6].why==='ساختن کاربر','bulk save is recorded',L[6]);
 await J(()=>{const u=DB.get('users',[]).find(x=>x.id==='c');sbApply(new Map([['users/c',{...u,roles:['سرپرست']}]]));});ok(await n()===7,'changes coming from the server are not recorded twice');
 await J(()=>{const m=new Map([['users/s',{id:'s',name:'ثبت',username:'s',active:true,roles:['کارشناس'],selfReg:true,regAt:'2026-12-01T10:00:00Z'}]]);sbApply(m);sbApply(m);});L=await last();ok(L.length===8&&L[7].why==='ثبت‌نام کاربر'&&L[7].byN==='ثبت'&&await J(()=>phRows()[7].id)==='sg-s-0','server sign-up recorded once with a fixed id',L[7]);
 ok(await J(()=>[...sbLocal().keys()].filter(k=>k.startsWith('records/__phist/')).length)===8,'history is synced');
 // صفحه
 ok(await J(()=>{const i=MENU.findIndex(x=>x[0]==='logs');return MENU[i+1][0]==='hist'&&MENU_GROUPS.find(g=>g.id==='data').items.join().includes('logs,hist');}),'menu item right after the event log');
 await J(()=>{buildDrawer();location.hash='#/hist';});await W(1200);ok(await pg.locator('.ph-page .tabulator-row').count()===8&&/مالی/.test(await pg.textContent('.ph-page')),'history table');await pg.screenshot({path:SH+'/phist.png'});
 await pg.selectOption('[data-k=kind]','chg');await W(700);ok(await pg.locator('.ph-page .tabulator-row').count()===2,'filter by change type');
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('.ph-csv')]);ok(/مالی/.test(fs.readFileSync(await dl.path(),'utf8')),'CSV');
 await pg.click('.fl-tab[data-tab=terms]');await W(1000);ok(await pg.locator('.ph-page .tabulator-row').count()>=5&&/پیش از ثبت سوابق/.test(await pg.textContent('.ph-page')),'periods table');await pg.screenshot({path:SH+'/pterms.png'});
 await J(()=>{location.hash='#/hist/posts?u=a';});await W(900);ok(await pg.locator('.ph-page .tabulator-row').count()===5&&await pg.inputValue('[data-k=user]')==='a','history of one user by address');
 ok(await J(()=>{const o=can;DB.set('auth',{on:true});window.currentUser=()=>({id:'q',roles:['کارشناس'],active:true});const r=allowedRoute('hist');return !r;}),'only user managers can open it');
 // حکم انتصاب (1.157.0)
 await J(()=>{DB.set('auth',{on:false});DB.set('roles',[...DB.get('roles',[]).filter(r=>r.name!=='دبیر'),{id:'rd',name:'دبیر',perms:[]}]);DB.set('domains',[{id:'d',name:'واحد',org:true,items:[{key:'1',value:'آموزش'}]}]);DB.set('users',[...DB.get('users',[]).filter(u=>u.id!=='h1'),{id:'h1',name:'هما',username:'homa',active:true,roles:[],units:[]}]);location.hash='#/users';});await W(300);await J(()=>{location.hash='#/users/uposts';});await W(500);
 await pg.selectOption('[data-k=user]','h1');await pg.selectOption('[data-k=role]','دبیر');await pg.selectOption('[data-k=unit]','d:1');await pg.fill('[data-k=dno]','۱۲/ق');await pg.fill('[data-k=dnote]','ابلاغ شد');await pg.click('.up-save');await W(400);
 let D=await J(()=>phRows().slice(-1)[0].data);ok(D.act==='add'&&D.dno==='۱۲/ق'&&D.dnote==='ابلاغ شد','decree is kept with the appointment',D);
 const nP=await n();await J(()=>{const id=JSON.stringify(['h1','دبیر','d:1']);document.querySelector('#fb-uposts-grid')||0;const b=document.querySelector('.up').parentNode;b.replaceChildren(userPostsPane(()=>{},{edit:id}));});ok(await pg.inputValue('[data-k=dno]')==='۱۲/ق','editing shows the current decree');await pg.fill('[data-k=dno]','13');await pg.click('.up-save');await W(300);
 D=await J(()=>[phRows().slice(-1)[0].data,phTerms().filter(t=>t.u==='h1'),phDecree('h1','دبیر','d:1')]);ok(D[0].act==='dec'&&await n()===nP+1&&D[1].length===1&&D[1][0].dno==='13'&&D[2].dno==='13','changing only the decree is recorded and does not start a new term',D);
 await J(()=>{location.hash='#/hist/terms';});await W(700);ok(/شماره حکم/.test(await pg.textContent('.up'))&&/13/.test(await pg.textContent('.up')),'terms list shows the decree');
 ok(!errs.length,'no page errors '+errs.join('|').slice(0,600));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
