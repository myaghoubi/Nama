// دریافت فایل‌های تشخیص چهره (1.156.1): کش، میزبان، مسیر جایگزین، کنترل اصالت و پیام خطا
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');let mode='404',hits=0;
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';if(p.startsWith('/vendor/face/')){hits++;if(mode==='404'){r.writeHead(404);return r.end();}if(mode==='html'){r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><title>x</title>');}
  if(mode==='crlf'&&!/\.bin$/.test(p)){r.writeHead(200,{'content-type':'text/plain'});return r.end(fs.readFileSync(path.join(ROOT,p),'utf8').replace(/\n/g,'\r\n'));}}
 fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,700)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),cx=await b.newContext({serviceWorkers:'block'}),pg=await cx.newPage();pg.setDefaultTimeout(60000);let cdn=0,down=false,bad=false;
 await cx.route(/googleapis|supabase/,r=>r.abort());await cx.route(/jsdelivr\.net|unpkg\.com/,r=>{const u=r.request().url();cdn++;if(down)return r.abort();if(bad&&/jsdelivr/.test(u))return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},body:'alert(1)'});return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},body:fs.readFileSync(path.join(ROOT,'vendor/face',u.split('/').pop()))});});
 const open=async()=>{await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof FACE!=='undefined'&&typeof KV_READY!=='undefined'&&KV_READY);hits=0;cdn=0;},load=()=>pg.evaluate(async()=>{const P=[];try{await FACE.load(p=>P.push(p));const c=document.createElement('canvas');c.width=c.height=240;c.getContext('2d').fillRect(0,0,240,240);const s=await FACE.scan(c);return {ok:['tinyFaceDetector','faceLandmark68Net','faceRecognitionNet'].every(n=>faceapi.nets[n].isLoaded),scan:s===null,p:P[P.length-1]};}catch(e){return {e:e.message};}}),clear=()=>pg.evaluate(()=>caches.delete('fb-face-1'));
 await open();let r=await load();ok(r.ok&&r.scan&&r.p===99&&cdn===7,'host without the files: fallback source is used, engine runs, progress is reported',[r,cdn]);
 await open();r=await load();ok(r.ok&&!hits&&!cdn,'second time comes from the device cache',[r,hits,cdn]);
 await clear();mode='html';await open();await pg.evaluate(async()=>{const c=await caches.open('fb-face-1');await c.put(new URL('vendor/face/face-api.js',location.href).href,new Response('<html>',{headers:{'content-type':'text/html'}}));});r=await load();ok(r.ok&&cdn===7,'an error page from the host, even one already cached, is rejected and replaced',[r,cdn]);
 await clear();bad=true;await open();r=await load();ok(r.ok&&cdn===14,'a tampered file is never run; next source is tried',[r,cdn]);bad=false;
 await clear();mode='crlf';await open();r=await load();ok(r.ok&&!cdn,'Windows line endings in a local copy are accepted',[r,cdn]);
 await clear();mode='ok';await open();r=await load();ok(r.ok&&!cdn&&hits===7,'complete host needs no other source',[r,hits,cdn]);
 await clear();mode='404';down=true;await open();r=await load();ok(/میزبان/.test(r.e||'')&&/HTTP 404/.test(r.e)&&/jsdelivr/.test(r.e)&&!/اتصال اینترنت/.test(r.e),'error says what failed where',r);
 down=false;r=await load();ok(r.ok,'retry works without reloading the page',r);
 await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
