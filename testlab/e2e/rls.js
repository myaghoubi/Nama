// امنیت سمت سرور: سرور شبیه‌سازی‌شده با قواعد security.sql — دستگاه با حساب غیرمدیر: تغییر فرم رد و به نسخهٔ سرور برگردانده می‌شود،
// رکوردها پذیرفته می‌شوند، هش گذرواژه (ucred) دیده نمی‌شود و حلقهٔ ارسال تکراری پیش نمی‌آید؛ دستگاه مدیر هش‌ها را دریافت می‌کند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const DB=new Map();let posts=[],refreshes=0;
const ADMIN_COLLS=null; // مدیر: همه‌چیز
const STAFF_WRITE=new Set(['records','cases']);
const isAdmin=q=>/admin/.test(q.headers.authorization||'');
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/auth/v1/token'){let body='';q.on('data',d=>body+=d);q.on('end',()=>{refreshes++;r.writeHead(200,{'content-type':'application/json'});r.end(JSON.stringify({access_token:'staff-token-r'+refreshes,refresh_token:'r',expires_in:3600}));});return;}
  if(u.pathname==='/rest/v1/fb_items'){
    if(q.method==='GET'){const adm=isAdmin(q),since=(u.searchParams.get('updated_at')||'gte.1970').slice(4),lim=+u.searchParams.get('limit')||1000,off=+u.searchParams.get('offset')||0;
      const fc=u.searchParams.get('coll'),fi=u.searchParams.get('id');
      let rows=[...DB.values()].filter(x=>x.updated_at>=since&&(adm||x.coll!=='ucred'));
      if(fc)rows=rows.filter(x=>x.coll===fc.slice(3));
      if(fi&&fi.startsWith('in.(')){const ids=fi.slice(4,-1).split(',').map(s=>s.replace(/^"|"$/g,''));rows=rows.filter(x=>ids.includes(x.id));}
      rows=rows.sort((a,b)=>a.updated_at<b.updated_at?-1:a.updated_at>b.updated_at?1:(a.coll+a.id<b.coll+b.id?-1:1)).slice(off,off+lim);
      r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify(rows));}
    let body='';q.on('data',d=>body+=d);q.on('end',()=>{const items=JSON.parse(body),adm=isAdmin(q);posts.push({adm,colls:[...new Set(items.map(x=>x.coll))]});
      if(!adm&&items.some(x=>!STAFF_WRITE.has(x.coll))){r.writeHead(403,{'content-type':'application/json'});return r.end(JSON.stringify({code:'42501',message:'new row violates row-level security policy for table "fb_items"'}));}
      const now=new Date().toISOString();items.forEach(x=>DB.set(x.coll+'/'+x.id,{...x,updated_at:now}));r.writeHead(201);r.end();});return;}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;const b=await chromium.launch();
 const dev=async(tok)=>{const pg=await (await b.newContext()).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.errs=errs;
   await pg.goto(base+'/');await pg.waitForFunction(()=>KV_READY);await pg.evaluate(([u,t])=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
     sbSet({url:u,anon:'x',session:{access_token:t,refresh_token:'r',expires_at:Date.now()+864e5,email:'a@b.c'},on:true});},[base,tok]);
   await pg.reload();await pg.waitForFunction(()=>KV_READY);await pg.waitForTimeout(400);
   await pg.evaluate(()=>{const o=sbSync;sbSync=(x={})=>x.why==='interval'||x.why==='change'?Promise.resolve({}):o(x);});return pg;};
 const sync=pg=>pg.evaluate(async()=>{for(let i=0;i<50&&sbBusy;i++)await sbBusy.catch(()=>{});clearTimeout(sbTimer);sbAgain=false;return sbSync({why:'manual'}).then(x=>x,e=>({err:e.message}));});
 // مدیر: فرم و کاربر با گذرواژه
 const A=await dev('admin-token');
 await A.evaluate(async()=>{Store.forms=[{id:'f1',title:'فرم اصلی',fields:[{id:'a',label:'الف',type:'text'}]}];const c=await makeCred('secret1');
   DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:[],active:true,...c}]);});
 let r=await sync(A);console.log('A',JSON.stringify(r));
 ok(DB.has('forms/f1')&&DB.has('ucred/u1')&&!DB.get('users/u1').data.hash,'admin pushes form, user without hash and ucred separately');
 // دستگاه کارمند
 const S=await dev('staff-token');r=await sync(S);console.log('S first',JSON.stringify(r));
 const s1=await S.evaluate(()=>({f:Store.forms.map(f=>f.title),u:DB.get('users',[]).map(u=>[u.username,!!u.hash])}));
 ok(s1.f.includes('فرم اصلی')&&s1.u.length===1&&s1.u[0][1]===false,'staff device gets form and user but not the password hash');
 // کارمند فرم را تغییر می‌دهد و رکورد ثبت می‌کند
 await S.evaluate(()=>{const f=Store.forms;f[0]={...f[0],title:'دستکاری‌شده'};Store.forms=f;const R=Store.records;R.f1=[{id:'r1',createdAt:Date.now(),data:{a:'x'}}];Store.records=R;});
 posts=[];r=await sync(S);console.log('S edit',JSON.stringify(r),JSON.stringify(posts));
 const s2=await S.evaluate(()=>({f:Store.forms[0].title,pend:sbDiff(sbLocal(),sbCfg().base,sbActive()).map(u=>u.coll+'/'+u.id)}));
 ok(DB.get('forms/f1').data.title==='فرم اصلی','server form unchanged (write rejected)');
 ok(s2.f==='فرم اصلی','staff device form reverted to server version');
 ok(DB.has('records/f1/r1'),'staff record accepted');
 ok(!s2.pend.length,'nothing left pending (no retry loop)');
 posts=[];r=await sync(S);ok(!posts.length,'next sync sends nothing');
 // کارمند کاربری با گذرواژه می‌سازد ⇒ ucred و users رد می‌شوند
 await S.evaluate(async()=>{const c=await makeCred('pw1234');DB.set('users',[...DB.get('users',[]),{id:'u2',name:'سارا',username:'sara',roles:[],active:true,...c}]);});
 posts=[];r=await sync(S);const s3=await S.evaluate(()=>({u:DB.get('users',[]).map(u=>u.username),pend:sbDiff(sbLocal(),sbCfg().base,sbActive()).length}));console.log(JSON.stringify(s3),JSON.stringify(posts));
 ok(!DB.has('users/u2')&&!DB.has('ucred/u2')&&!s3.u.includes('sara')&&s3.pend===0,'staff cannot create users; local change reverted, no loop');
 const v=await S.evaluate(async()=>(await sbVerify()).bad);ok(v===0,'verify clean on staff device (ucred excluded)');
 // مدیر هش را از ucred دریافت می‌کند (دستگاه دوم مدیر)
 const A2=await dev('admin-token-2');r=await sync(A2);
 ok(await A2.evaluate(()=>!!(DB.get('users',[]).find(u=>u.id==='u1')||{}).hash),'second admin device receives password hash from ucred');
 ok(await A2.evaluate(async()=>{const u=DB.get('users',[]).find(x=>x.id==='u1');return (await deriveHash('secret1',u.salt,u.kdf))===u.hash;}),'received hash works for local login');
 ok(refreshes>=1,'rejected write triggers one token refresh (role may have changed)');
 console.log('errs',A.errs,S.errs,A2.errs);ok(![...A.errs,...S.errs,...A2.errs].length,'no page errors');await b.close();app.close();})();
