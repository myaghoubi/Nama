const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const DB=new Map();let failPost=0,posts=0,lastIso='';
const iso=(t=Date.now())=>{let s=new Date(t).toISOString();return s;};
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),lim=+u.searchParams.get('limit')||1000,off=+u.searchParams.get('offset')||0;
      const rows=[...DB.values()].filter(x=>x.updated_at>=since).sort((a,b)=>a.updated_at<b.updated_at?-1:a.updated_at>b.updated_at?1:(a.coll+a.id<b.coll+b.id?-1:1)).slice(off,off+lim);
      r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',()=>{posts++;if(failPost&&posts===failPost){r.writeHead(500,{'content-type':'application/json'});return r.end('{"message":"injected failure"}');}
      const now=iso();JSON.parse(body).forEach(x=>{DB.set(x.coll+'/'+x.id,{...x,updated_at:now})});r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html','.sql':'text/plain'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port,base=`http://localhost:${port}`;const b=await chromium.launch();
 const dev=async(sample)=>{const pg=await (await b.newContext()).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.errs=errs;
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(([u,s])=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});if(s)installSample();
     sbSet({url:u,anon:'x',session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},[base,sample]);await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(500);
   await pg.evaluate(()=>{const o=sbSync;window.__noauto=false;sbSync=(x={})=>window.__noauto&&(x.why==='interval'||x.why==='change')?Promise.resolve({}):o(x);});return pg;};
 const sync=(pg,o)=>pg.evaluate(async o=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync(o).then(x=>x,e=>({err:e.message}));},o||{why:'manual'});
 const verify=pg=>pg.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});const r=await sbVerify();return {bad:r.bad,q:r.queued,C:Object.fromEntries(Object.entries(r.C).map(([c,g])=>[c,[g.local,g.server,g.onlyLocal.length,g.onlyServer.length,g.diff.length,g.onlyLocal.slice(0,3),g.diff.slice(0,3)]]))};});

 const A=await dev(false);
 await A.evaluate(async()=>{DB.set('roles',[...DB.get('roles',[]),{id:'r9',name:'کارشناس',perms:['records']}]);const c=await makeCred('secret1');
   DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['کارشناس'],active:true,...c},{id:'u2',name:'سارا',username:'sara@uni.ac.ir',email:'sara@uni.ac.ir',roles:['کارشناس'],active:true,google:true,googleSub:'g1'}]);
   DB.set('gauth',{clientId:'1-a.apps.googleusercontent.com',signup:true,approve:true,roles:['کارشناس'],domains:'uni.ac.ir'});});
 await A.waitForTimeout(5500);
 ok(DB.has('users/u1')&&DB.has('users/u2'),'users auto-synced to server');ok(DB.has('gauth/main')&&DB.get('gauth/main').data.clientId.startsWith('1-a'),'gauth auto-synced');
 ok(!DB.get('users/u1').data.hash&&!!(DB.get('ucred/u1')||{data:{}}).data.hash,'password hash carried separately (ucred), not in the user row');
 const B=await dev(false);let r=await sync(B);console.log('B',JSON.stringify(r));
 const bs=await B.evaluate(()=>({u:DB.get('users',[]).map(x=>x.username),g:DB.get('gauth',{})}));console.log(bs);
 ok(bs.u.includes('ali')&&bs.u.includes('sara@uni.ac.ir'),'B received users');ok(bs.g.clientId==='1-a.apps.googleusercontent.com'&&bs.g.approve,'B received google settings');
 // B: login with A's password
 await B.evaluate(()=>{DB.set('auth',{on:true});clearSession();});await B.reload();await B.waitForTimeout(700);
 await B.evaluate(()=>window.__noauto=true);
 ok(await B.locator('.g-wrap').count()===1,'B login page shows Google button from synced settings');
 await B.fill('.login input[type=text]','ali');await B.fill('.login input[type=password]','secret1');await B.click('.login .btn.primary');await B.waitForTimeout(1500);
 ok(await B.evaluate(()=>(currentUser()||{}).id==='u1'),'B: synced user logs in with password');
 // B edits gauth & deactivates user -> A gets it
 await B.evaluate(()=>{DB.set('gauth',{...DB.get('gauth',{}),signup:false});const us=DB.get('users',[]);us.find(x=>x.id==='u2').active=false;DB.set('users',us);});
 r=await sync(B);await A.evaluate(()=>window.__noauto=true);r=await sync(A);
 const as=await A.evaluate(()=>({s:DB.get('gauth',{}).signup,a:DB.get('users',[]).find(x=>x.id==='u2').active}));ok(as.s===false&&as.a===false,'A received B changes '+JSON.stringify(as));
 // delete user on A -> removed on B
 await A.evaluate(()=>DB.set('users',DB.get('users',[]).filter(x=>x.id!=='u2')));await sync(A);await sync(B);
 ok(await B.evaluate(()=>!DB.get('users',[]).some(x=>x.id==='u2')),'user deletion synced');
 // clearing google settings -> deleted row -> other side {}
 await A.evaluate(()=>DB.set('gauth',{}));await sync(A);ok(DB.get('gauth/main').deleted===true,'cleared settings = deleted row');await sync(B);
 ok(await B.evaluate(()=>!DB.get('gauth',{}).clientId),'B google settings cleared');
 // toggle category off: users not pushed
 await A.evaluate(()=>sbSet({colls:{...(sbCfg().colls||{}),users:false}}));
 await A.evaluate(()=>{const us=DB.get('users',[]);us.push({id:'u3',name:'x',username:'x',roles:[],active:true,hash:'h',salt:'s'});DB.set('users',us);});await sync(A);
 ok(!DB.has('users/u3'),'users category off -> not pushed');
 // duplicate usernames from two devices: both can log in
 await B.evaluate(async()=>{const c=await makeCred('other99');const us=DB.get('users',[]);us.push({id:'u4',name:'علی ۲',username:'ali',roles:['کارشناس'],active:true,...c});DB.set('users',us);clearSession();});
 await B.reload();await B.waitForTimeout(700);
 await B.fill('.login input[type=text]','ali');await B.fill('.login input[type=password]','other99');await B.click('.login .btn.primary');await B.waitForTimeout(1500);
 ok(await B.evaluate(()=>(currentUser()||{}).id==='u4'),'same username from another device logs in by its own password');
 // UI
 await A.evaluate(()=>{location.hash='#/sync';});await A.waitForTimeout(800);
 const t=await A.evaluate(()=>[...document.querySelectorAll('#app .sw-row')].map(x=>x.innerText.replace(/\s+/g,' ')));console.log(t);
 ok(t.some(x=>x.includes('کاربران'))&&t.some(x=>x.includes('تنظیم ورود با گوگل')),'sync page lists users & google categories');
 const cards=await A.$$('#app .card');await cards[1].screenshot({path:(process.env.SHOTS||require('os').tmpdir())+'/sync_colls2.png'});
 console.log('errs',A.errs,B.errs);await b.close();app.close();})();
