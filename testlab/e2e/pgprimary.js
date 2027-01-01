// رنگ اصلی و زمینهٔ پورتال: همگام‌سازی، دریافت روی دستگاه تازه و استقلال از پلت رنگی برنامه
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');let PUB=[];
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}/`,b=await chromium.launch(),errs=[];
 const dev=async()=>{const cx=await b.newContext({serviceWorkers:'block'});await cx.route(/googleapis|gstatic/,r=>r.abort());await cx.route(/supabase\.co/,r=>/fb_portal_get/.test(r.request().url())?r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(PUB)}):r.abort());
  const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(base);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});return pg;};
 const A=await dev();
 const made=await A.evaluate(async()=>{DB.set('portal',[{id:'h',title:'خانه',home:true,blocks:[{id:'g',t:'login',text:'ورود'}],layout:[{t:'f',id:'g'}]}]);pgSetSave({fixedPrimary:true,primaryColor:'#ff0000',fixedPageColor:true,pageColor:'#00ff00'});
  return {rows:JSON.parse(JSON.stringify([...sbLocal()].filter(([k])=>k.startsWith('portal/')))),pub:JSON.parse(JSON.stringify(await pgSnapPages(portalPages())))};});
 const palette=pg=>pg.evaluate(()=>{palApply({on:true,light:{pri:'#008000',pri2:'#00aaaa'},dark:{pri:'#88ff88'}});});
 const look=pg=>pg.evaluate(()=>{const v=(el,n)=>getComputedStyle(el).getPropertyValue(n).trim(),R=document.documentElement,x=document.body.appendChild(document.createElement('button'));x.className='btn primary';const out={root:v(R,'--pri'),pri2:v(R,'--pri2'),pal:v(R,'--pal-pri'),outside:getComputedStyle(x).backgroundColor,meta:document.querySelector('meta[name=theme-color]')?.content,login:getComputedStyle(document.querySelector('.pg-login')||x).backgroundColor,bg:getComputedStyle(document.querySelector('.pg-pub-bg')||document.body).backgroundColor};x.remove();return out;});
 const good=r=>r.root==='#ff0000'&&r.pri2==='#ff0000'&&r.pal==='#ff0000'&&r.outside==='rgb(255, 0, 0)'&&r.login==='rgb(255, 0, 0)'&&r.bg==='rgb(0, 255, 0)'&&r.meta!=='#008000';
 // دستگاه عضو تازه
 const B=await dev();await palette(B);const pushed=await B.evaluate(rows=>{let n=0;const f=portalSchedulePush;portalSchedulePush=()=>{n++;};sbApply(new Map(rows));portalSchedulePush=f;return n;},made.rows);
 ok(await B.evaluate(()=>pgSet().primaryColor==='#ff0000'&&pgSet().pageColor==='#00ff00'),'both colors reach a second device by sync');ok(pushed===1,'synced portal changes refresh the public copy',pushed);
 await B.evaluate(()=>{location.hash='#/site';});await B.waitForTimeout(700);let r=await look(B);ok(good(r),'member sees the portal color, not the palette',r);
 await B.evaluate(()=>{location.hash='#/forms';});await B.waitForTimeout(600);r=await look(B);ok(r.root==='#008000'&&r.outside==='rgb(0, 128, 0)','app pages keep the palette',r);
 // بازدیدکنندهٔ تازه
 PUB=made.pub;const V=await dev();await palette(V);await V.evaluate(()=>{location.hash='#/gu';});await V.waitForSelector('.pg-login');await V.waitForTimeout(400);r=await look(V);ok(good(r),'new visitor receives the portal color',r);
 // خاموش ⇒ همان پلت
 await B.evaluate(()=>{pgSetSave({fixedPrimary:false});location.hash='#/site';});await B.waitForTimeout(700);r=await look(B);ok(r.root==='#008000'&&r.login==='rgb(0, 128, 0)','switched off: the palette is used',r);
 ok(!errs.length,'no page errors',errs);await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
