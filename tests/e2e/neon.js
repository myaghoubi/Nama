// اتصال مستقیم PostgreSQL (Neon) از مرورگر: درخواست به نقطهٔ HTTP درست (api.<region>…/sql) با سرآیند Neon-Connection-String و پارامترهای $1…
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 const seen=[];
 await pg.route(/neon\.tech/,async rt=>{const q=rt.request();seen.push({url:q.url(),cs:q.headers()['neon-connection-string'],ct:q.headers()['content-type']||'',body:q.postDataJSON()});
   await rt.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({rows:[{x:1}],rowCount:1})});});
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 const CS='postgresql://neondb_owner:secret@ep-cool-sun-a1b2c3-pooler.c-2.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
 const r=await pg.evaluate(async cs=>{const d=dbDriver({k:'neon',conn:cs});return await d.call('SELECT ? AS x, ? AS y',[1,'a']);},CS);
 console.log(JSON.stringify(seen),JSON.stringify(r));
 ok(seen.length===1&&seen[0].url==='https://api.c-2.us-east-2.aws.neon.tech/sql','HTTP endpoint is api.<rest of host>/sql (as in the official driver)');
 ok(seen[0].cs===CS&&seen[0].body.query==='SELECT $1 AS x, $2 AS y'&&JSON.stringify(seen[0].body.params)==='["1","a"]','connection string header and $n parameters');
 ok(r.rows[0].x===1,'rows returned');
 ok(!/json/i.test(seen[0].ct),'no application/json Content-Type (not in Neon CORS allow-list; avoids preflight rejection)');
 const bad=await pg.evaluate(()=>{try{dbDriver({k:'neon',conn:'mysql://x'});return 'ok';}catch(e){return e.message;}});ok(/postgresql/.test(bad),'non-postgres string rejected');
 // تشخیص علت: سرور مسدود، یا سرور در دسترس ولی درخواست ردشده
 await pg.unroute(/neon\.tech/);
 await pg.route(/neon\.tech/,rt=>rt.abort('internetdisconnected'));
 let m=await pg.evaluate(async cs=>{try{await dbDriver({k:'neon',conn:cs}).call('select 1',[]);return 'ok';}catch(e){return e.message;}},CS);console.log(m);
 ok(/دسترسی نیست/.test(m)&&/api\.c-2/.test(m),'unreachable host reported as blocked network');
 await pg.unroute(/neon\.tech/);
 await pg.route(/neon\.tech/,rt=>rt.request().method()==='POST'?rt.abort('accessdenied'):rt.fulfill({status:404,body:''}));
 m=await pg.evaluate(async cs=>{try{await dbDriver({k:'neon',conn:cs}).call('select 1',[]);return 'ok';}catch(e){return e.message;}},CS);console.log(m);
 ok(/در دسترس است ولی/.test(m),'reachable host with rejected request reported as CORS/settings');
 ok(!errs.length,'no page errors');await b.close();app.close();})();
