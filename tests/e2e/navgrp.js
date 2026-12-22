const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const LANG=process.env.LANG2||'fa';
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const pg=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${port}/`);await pg.evaluate(l=>{DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);localStorage.removeItem('fbx.navgroups');},LANG);await pg.reload();await pg.waitForTimeout(700);
 const st=()=>pg.evaluate(()=>[...document.querySelectorAll('.dr-grp')].map(g=>({g:g.dataset.g,closed:g.classList.contains('closed'),inert:g.querySelector('.dr-gi').inert,h:Math.round(g.querySelector('.dr-gi').getBoundingClientRect().height),n:g.querySelectorAll('.dr-item').length})));
 let s=await st();console.log(JSON.stringify(s));
 console.log(JSON.stringify(await pg.evaluate(()=>[...document.querySelectorAll('.dr-grp')].map(g=>g.querySelector('.dr-gt').textContent+': '+[...g.querySelectorAll('.dr-t')].map(x=>x.textContent).join(' | ')))));ok(s.length===4&&s.every(x=>!x.closed&&x.h>0),'4 groups, all open by default');
 ok(await pg.evaluate(()=>document.querySelector('.dr-list>.dr-item')?.dataset.id==='home'),'home stays above groups');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/nav_open_${LANG}.png`,clip:{x:LANG==='fa'?990:0,y:0,width:290,height:900}});
 // collapse design + data
 await pg.click('.dr-grp[data-g=design] .dr-gh');await pg.click('.dr-grp[data-g=data] .dr-gh');await pg.waitForTimeout(400);
 s=await st();const d=s.find(x=>x.g==='design');ok(d.closed&&d.inert&&d.h===0,'group collapses (hidden, not focusable)');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/nav_closed_${LANG}.png`,clip:{x:LANG==='fa'?990:0,y:0,width:290,height:700}});
 // persists over reload
 await pg.reload();await pg.waitForTimeout(700);s=await st();ok(s.find(x=>x.g==='design').closed&&s.find(x=>x.g==='data').closed,'state persists after reload');
 // navigating into collapsed group opens it
 await pg.evaluate(()=>location.hash='#/forms');await pg.waitForTimeout(500);s=await st();ok(!s.find(x=>x.g==='design').closed&&s.find(x=>x.g==='data').closed,'active page opens its group');
 // keyboard: Enter toggles
 await pg.focus('.dr-grp[data-g=work] .dr-gh');await pg.keyboard.press('Enter');await pg.waitForTimeout(300);ok((await st()).find(x=>x.g==='work').closed,'keyboard toggles group');
 ok(await pg.evaluate(()=>document.querySelector('.dr-grp[data-g=work] .dr-gh').getAttribute('aria-expanded'))==='false','aria-expanded updated');
 // rail mode: headers hidden, items visible, not inert
 await pg.evaluate(()=>toggleNav());await pg.waitForTimeout(400);
 s=await st();ok(s.every(x=>x.h>0&&!x.inert),'icon-rail mode shows all items (separators instead of headers)');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/nav_rail_${LANG}.png`,clip:{x:LANG==='fa'?1212:0,y:0,width:68,height:900}});
 await pg.evaluate(()=>toggleNav());await pg.waitForTimeout(300);
 // skins
 for(const sk of ['horizon','dock','compact','paper']){await pg.evaluate(k=>setSkin(k),sk);await pg.waitForTimeout(400);
   const r=await pg.evaluate(()=>({vis:[...document.querySelectorAll('.dr-item')].filter(a=>a.getBoundingClientRect().height>0).length,all:document.querySelectorAll('.dr-item').length,hdr:[...document.querySelectorAll('.dr-gh')].some(x=>getComputedStyle(x).display!=='none'),inert:[...document.querySelectorAll('.dr-gi')].some(x=>x.inert),ov:document.body.scrollWidth>innerWidth+2,closedH:[...document.querySelectorAll('.dr-grp.closed .dr-gi')].map(x=>Math.round(x.getBoundingClientRect().height))}));
   console.log(sk,JSON.stringify(r));ok(['horizon','dock'].includes(sk)?(!r.hdr&&!r.inert&&r.vis===r.all):(r.hdr&&r.inert&&r.closedH.length>0&&r.closedH.every(h=>h===0)),`skin ${sk}: ${['horizon','dock'].includes(sk)?'flat menu':'groups work'}`);
   if(sk==='compact')await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/nav_compact_${LANG}.png`,clip:{x:LANG==='fa'?1048:0,y:0,width:232,height:700}});}
 await pg.evaluate(()=>setSkin('classic'));
 // mobile
 await pg.setViewportSize({width:390,height:800});await pg.evaluate(()=>openDrawer());await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>[...document.querySelectorAll('.dr-gh')].every(x=>getComputedStyle(x).display!=='none')),'mobile drawer shows group headers');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/nav_mobile_${LANG}.png`});
 // home tiles grouped
 await pg.setViewportSize({width:1280,height:900});await pg.evaluate(()=>{closeDrawer();location.hash='#/';});await pg.waitForTimeout(500);
 // (از 0.68.0 صفحهٔ خانه داشبورد است و کاشی ندارد)
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/nav_home_${LANG}.png`});
 console.log('errs',errs);await b.close();app.close();})();
