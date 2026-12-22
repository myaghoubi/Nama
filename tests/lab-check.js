// سنجش سازگاری «آزمون برنامه»: همهٔ tests/e2e/*.js را داخل خود برنامه با موتور testlab/pwlite.js اجرا می‌کند (همان کاری که صفحهٔ #/tests می‌کند).
// استفاده: node tests/lab-check.js [نام‌ها…]   خروجی کامل: $TMPDIR/labres.json
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:1400,height:1000}})).newPage();
 const perr=[];pg.on('pageerror',e=>perr.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('marker','real');});await pg.reload();await pg.waitForTimeout(800);
 await pg.addScriptTag({url:'testlab/pwlite.js'});
 await pg.evaluate(()=>{const d=document.createElement('div');d.id='tlhost';d.style.cssText='position:fixed;left:-20000px;top:0;width:1400px';document.body.appendChild(d);});
 const files=(process.argv.slice(2).length?process.argv.slice(2).map(f=>f+'.js'):fs.readdirSync(path.join(ROOT,fs.existsSync(path.join(ROOT,'testlab/e2e'))?'testlab/e2e':'tests/e2e')).filter(f=>f.endsWith('.js')&&f!=='testlab.js'&&!f.startsWith('_')).sort());
 const res=[];
 for(const f of files){const t0=Date.now();
   const DIRX=fs.existsSync(path.join(ROOT,'testlab/e2e'))?'testlab/e2e/':'tests/e2e/';
   const r=await pg.evaluate(async([f,DIR])=>{try{return await PWLite.runFile({url:DIR+f},{host:document.getElementById('tlhost'),timeout:180000});}catch(e){return {name:f,pass:0,fails:['FAIL harness: '+e.message],out:'',ms:0};}},[f,DIRX]);
   res.push(r);console.log(`${r.ok?'✓':r.skipped?'⊘':'✗'} ${f.padEnd(16)} ${String(r.pass).padStart(3)} pass ${r.fails.length?r.fails.length+' fail':''} ${(r.ms/1000).toFixed(0)}s ${r.skipped?'['+r.skipped+']':''}${r.partial?' {partial: '+r.partial+'}':''}`);
   if(!r.ok&&!r.skipped){r.fails.slice(0,4).forEach(l=>console.log('    '+l.slice(0,220)));if(!r.fails.length)console.log(r.out.split('\n').slice(-6).map(l=>'    '+l.slice(0,200)).join('\n'));}
 }
 const mk=await pg.evaluate(()=>({m:localStorage.getItem('marker'),zt:Object.keys(localStorage).length,raw:(()=>{const S=Storage.prototype;return 0;})()}));
 const rawKeys=await pg.evaluate(()=>{const n=[];for(let i=0;i<localStorage.length;i++)n.push(localStorage.key(i));return n.filter(k=>/^o~zt/.test(k)).length;});
 console.log(`\n${res.filter(r=>r.ok).length} ok / ${res.filter(r=>r.skipped).length} skipped / ${res.filter(r=>!r.ok&&!r.skipped).length} failed of ${res.length}; marker=${mk.m}; parent errors=${perr.length}`);perr.slice(0,5).forEach(e=>console.log('  perr',e.slice(0,200)));
 fs.writeFileSync(path.join(require('os').tmpdir(),'labres.json'),JSON.stringify(res,null,1));
 await b.close();app.close();})();
