// رمزنگاری رشته‌های اتصال در localStorage (fb.remote و fbo.list) با کلید غیرقابل‌استخراج دستگاه در IndexedDB
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const U=`http://localhost:${app.address().port}/`;const b=await chromium.launch();
 const ctx=await b.newContext();await ctx.route(/supabase\.co|neon\.tech|turso\.io/,r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:15000});};
 // متن سادهٔ قدیمی پیش از بارگذاری (مهاجرت)
 await pg.addInitScript(()=>{if(!localStorage.getItem('fb.seeded')){localStorage.setItem('fb.seeded','1');localStorage.setItem('fb.sample','1');
   localStorage.setItem('fb.remote',JSON.stringify({id:'legacy',desc:{k:'neon',conn:'postgresql://u:OLDPLAINPW@h.neon.tech/db'},session:null}));
   localStorage.setItem('fbo.list',JSON.stringify([{id:'acme',name:'آکمه',dev:'dev-1',tok:'DEVTOKSECRET',db:{kind:'remote',dbs:[{id:'a',name:'A',desc:{k:'turso',conn:'libsql://x.turso.io?authToken=TURSOTOK'}},{id:'b',name:'B',desc:{k:'gateway',url:'https://gw',instance:'i1',key:'GWKEY'}}],primary:'a'}}]));}});
 await pg.goto(U);await boot();await pg.waitForTimeout(300);
 const raw=()=>pg.evaluate(()=>localStorage.getItem('fb.remote')+'|'+localStorage.getItem('fbo.list'));
 let r=await raw();
 ok(!/OLDPLAINPW|DEVTOKSECRET|TURSOTOK|GWKEY/.test(r)&&(r.match(/§sec1:/g)||[]).length>=4,'existing plaintext connection strings are encrypted on first boot (migration)');
 let v=await pg.evaluate(()=>({c:RM().desc.conn,l:orgList()[0]}));
 ok(v.c.includes('OLDPLAINPW')&&v.l.tok==='DEVTOKSECRET'&&v.l.db.dbs[0].desc.conn.includes('TURSOTOK')&&v.l.db.dbs[1].desc.key==='GWKEY'&&v.l.db.dbs[1].desc.url==='https://gw','app still reads plaintext through RM()/orgList()');
 // اتصال تازه
 await pg.evaluate(async()=>{const d={k:'neon',conn:'postgresql://u:NEWPW123@h2.neon.tech/db'};await secPrime(d);rmSet({id:'n2',desc:d});});
 r=await raw();ok(!/NEWPW123/.test(r),'new connection saved encrypted (primed before save)');
 await pg.evaluate(()=>{rmSet({desc:{k:'turso',conn:'libsql://y.turso.io?authToken=UNPRIMED'}});});
 await pg.waitForTimeout(200);r=await raw();ok(!/UNPRIMED/.test(r)&&(await pg.evaluate(()=>RM().desc.conn)).includes('UNPRIMED'),'unprimed secret is encrypted and re-saved right after');
 // بارگذاری دوباره
 await pg.reload();await boot();
 v=await pg.evaluate(()=>({c:RM().desc.conn,t:orgList()[0].tok}));ok(v.c.includes('UNPRIMED')&&v.t==='DEVTOKSECRET','after reload the app decrypts with the device key');
 const key=await pg.evaluate(()=>new Promise(res=>{const q=idbOpenShared('fbsec',1);q.onsuccess=()=>{const g=q.result.transaction('k').objectStore('k').get('aes');g.onsuccess=()=>res({ext:g.result.extractable,alg:g.result.algorithm.name});};}));
 ok(key.ext===false&&key.alg==='AES-GCM','device key is a non-extractable AES-GCM CryptoKey');
 const exp=await pg.evaluate(()=>new Promise(res=>{const q=idbOpenShared('fbsec',1);q.onsuccess=()=>{const g=q.result.transaction('k').objectStore('k').get('aes');g.onsuccess=()=>crypto.subtle.exportKey('raw',g.result).then(()=>res('exported'),e=>res('refused'));};}));
 ok(exp==='refused','the key cannot be exported');
 // رونوشت localStorage در مرورگر دیگر
 const dump=await pg.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k);}return o;});
 const ctx2=await b.newContext();await ctx2.route(/supabase\.co|neon\.tech|turso\.io/,r=>r.abort());const p2=await ctx2.newPage();
 await p2.addInitScript(d=>{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');for(const [k,v] of Object.entries(d))localStorage.setItem(k,v);}},dump);
 await p2.goto(U);await p2.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 const s2=await p2.evaluate(()=>JSON.stringify({r:RM(),l:orgList()}));
 ok(!/UNPRIMED|DEVTOKSECRET|TURSOTOK|GWKEY|OLDPLAINPW|NEWPW123/.test(s2),'a copy of localStorage in another browser reveals no connection secret');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
