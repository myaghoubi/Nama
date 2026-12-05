const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const LANG=process.env.LANG2||'fa',VW=+(process.env.VW||1280);
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const pg=await (await b.newContext({viewport:{width:VW,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='res');DEMO_QUIET=true;await installSystem(sy);await demoInstall(sy,()=>{});await installSystem(INFO_SYSTEMS.find(x=>x.id==='art'));});
 // admin user, login twice
 const uid=await pg.evaluate(()=>{const us=DB.get('users',[]);const rs=DB.get('roles',[]);let ad=rs.find(r=>(r.perms||[]).includes('users'));if(!ad){ad={id:uid(),name:'مدیر کل',perms:PERMS.map(p=>p[0])};rs.push(ad);DB.set('roles',rs);}
   const demo=us.find(u=>u.demo==='res');const u=demo||{id:'u_adm',name:'مدیر آزمون',username:'adm',roles:[ad.name],active:true,hash:'x'};if(!(u.roles||[]).includes(ad.name))u.roles=[...(u.roles||[]),ad.name];u.hash=u.hash||'x';
   if(!demo)us.push(u);DB.set('users',us);DB.set('auth',{on:true});setSession(u.id,true);return u.id;});
 await pg.evaluate(id=>{const us=DB.get('users',[]);const u=us.find(x=>x.id===id);u.lastLogin=Date.now()-86400000*2;u.lastDevice='Firefox / Windows';DB.set('users',us);setSession(id,true);},uid);
 await pg.reload();await pg.waitForTimeout(500);
 for(const h of ['#/forms','#/reports','#/cases/inbox','#/forms','#/cases/mine','#/forms','#/packages','#/reports','#/settings','#/domains','#/'])
   {await pg.evaluate(x=>location.hash=x,h);await pg.waitForTimeout(250);}
 await pg.waitForTimeout(1500);
 const d=await pg.evaluate(()=>{const q=s=>[...document.querySelectorAll(s)];return {
   kpis:q('.hv-kpi').map(k=>k.innerText.replace(/\s+/g,' ')),
   bars1:(q('.hv-card')[0].querySelector('.cjs')||{})._chart?.data.labels.length||0,bars2:(q('.hv-card')[1].querySelector('.cjs')||{})._chart?.data.labels.length||0,
   donut:((q('.hv-card')[2].querySelector('.cjs')||{})._chart?.data.datasets[0].data.length||0)+1,legend:q('.hv-dlegend li').map(l=>l.innerText.replace(/\s+/g,' ')),
   pct:q('.hv-dlegend li b').reduce((n,b)=>n+parseFloat(b.textContent.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace('٫','.')),0),
   last:q('.hv-me .hv-card')[0].innerText.replace(/\s+/g,' '),mine:q('.hv-me .hv-card')[1].innerText.replace(/\s+/g,' ').slice(0,120),
   inbox:q('.hv-inbox b').map(b=>b.textContent),pages:q('.hv-pages li').map(l=>l.innerText.replace(/\s+/g,' ')),
   oldTiles:q('.tile').length,ov:document.body.scrollWidth>innerWidth+2};});
 console.log(JSON.stringify(d,null,1));
 ok(d.kpis.length===4,'4 KPI cards');ok(d.bars1>=1&&d.bars2>=2,'per-system bar charts');ok(d.donut>=2&&Math.abs(d.pct-100)<2,'donut segments sum ≈100%');
 ok(/Firefox \/ Windows/.test(d.last),'previous login shown');ok(d.pages.length===5&&/(فرم‌های اطلاعاتی|Forms)/.test(d.pages[0]),'top-5 pages (forms most used)');
 ok(!/خطایی رخ داد|An error occurred/.test(await pg.evaluate(()=>document.body.innerText)),"no route error");ok(d.oldTiles===0,'menu tiles & latest records removed');ok(!d.ov,'no horizontal overflow');
 const truth=await pg.evaluate(()=>{const cs=casesAll();return {run:cs.filter(c=>!CASE_FIN(c.status)).length,done:cs.filter(c=>CASE_FIN(c.status)).length};});
 ok(d.kpis.some(k=>k.includes(LANG==='fa'?String(truth.run).replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[c]):String(truth.run))),'running-case KPI matches data ('+truth.run+')');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/home_${LANG}_${VW}.png`,fullPage:false});
 await pg.evaluate(()=>document.body.scrollTo(0,99999));await pg.waitForTimeout(200);await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/home2_${LANG}_${VW}.png`});
 // dark
 await pg.evaluate(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});applySettings();document.body.scrollTo(0,0);});await pg.waitForTimeout(300);await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/home_dark_${LANG}_${VW}.png`});
 // casePct sanity
 const pc=await pg.evaluate(()=>{const cs=casesAll();const o=cs.filter(c=>c.status==='open').slice(0,40).map(casePct);return {min:Math.min(...o),max:Math.max(...o),fin:casePct(cs.find(c=>c.status==='completed'))};});
 console.log('pct',pc);ok(pc.min>=0&&pc.max<100&&pc.fin===100,'progress in range');
 console.log('errs',errs);await b.close();app.close();})();
