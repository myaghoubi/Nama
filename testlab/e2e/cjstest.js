const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',VW=+(process.env.VW||1280),THEME=process.env.THEME||'';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:VW,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(([l,t])=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);if(t)DB.set('settings',{...DB.get('settings',{}),theme:t});},[LANG,THEME]);await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='res');DEMO_QUIET=true;await installSystem(sy);await demoInstall(sy,()=>{});await installSystem(INFO_SYSTEMS.find(x=>x.id==='art'));});
 // pick a report with a dimension, render as every chart type
 const info=await pg.evaluate(()=>{const reps=DB.get('reports',[]).map(rbFromLegacy).filter(r=>(r.dims||[]).length);return {n:DB.get('reports',[]).length,withDim:reps.length,id:reps[0]&&reps[0].id,dims:reps[0]&&reps[0].dims.length,ms:reps[0]&&reps[0].measures.length};});
 console.log(info);ok(info.withDim>0,'demo has a report with a dimension');
 const types=['bar','hbar','stack','stack100','line','area','pie','donut'];
 for(const t of types){
   const r=await pg.evaluate(async([id,t])=>{const rep={...rbFromLegacy(DB.get('reports',[]).find(x=>x.id===id)),chart:t};
     if(['stack','stack100'].includes(t)&&rep.dims.length<2){/* need 2 dims for multi-series: add a second dim from available columns */}
     const host=document.querySelector('#app');host.replaceChildren(h('div',{class:'card',style:'max-width:900px'},h('h3',{},t),reportBody(rep)));
     for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,50));const w=host.querySelector('.cjs');if(w&&w._chart)break;}
     const w=host.querySelector('.cjs');const ch=w&&w._chart;
     return {canvas:!!host.querySelector('canvas'),chart:!!ch,type:ch&&ch.config.type,ds:ch?ch.data.datasets.length:0,pts:ch?ch.data.datasets[0].data.length:0,h:w&&w.getBoundingClientRect().height,cw:host.querySelector('canvas')&&host.querySelector('canvas').width,svg:host.querySelectorAll('.viz svg').length};},[info.id,t]);
   ok(r.chart&&r.pts>0&&r.cw>0&&r.svg===0,`report ${t} → Chart.js ${r.type} (${r.ds} series, ${r.pts} pts, h=${Math.round(r.h)})`);
   await pg.waitForTimeout(350);await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/cjs_${t}_${LANG}${THEME?'_d':''}.png`});
 }
 // scatter: synthetic
 const sc=await pg.evaluate(async()=>{const host=document.querySelector('#app');host.replaceChildren(h('div',{class:'card'},vizScatter([{x:1,y:2,l:'a'},{x:3,y:5,l:'b'},{x:4,y:1}],'طول','عرض')));
   for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,50));const w=host.querySelector('.cjs');if(w&&w._chart)break;}const w=host.querySelector('.cjs');return w&&w._chart&&w._chart.config.type;});
 ok(sc==='scatter','scatter via Chart.js');
 // tooltip shows formatted value on hover (bar)
 await pg.evaluate(async id=>{const rep={...rbFromLegacy(DB.get('reports',[]).find(x=>x.id===id)),chart:'bar'};const host=document.querySelector('#app');host.replaceChildren(h('div',{class:'card'},reportBody(rep)));},info.id);
 await pg.waitForTimeout(800);
 const tip=await pg.evaluate(()=>{const ch=document.querySelector('.cjs')._chart;const el=ch.getDatasetMeta(0).data[0];ch.tooltip.setActiveElements([{datasetIndex:0,index:0}],{x:el.x,y:el.y});ch.update();const t=ch.tooltip;return {title:t.title,body:(t.body||[]).map(b=>b.lines.join(' '))};});
 console.log('tooltip',tip);ok(tip.body.length>0,'tooltip has body');
 // fallback when Chart.js missing
 const fb=await pg.evaluate(async()=>{const C=window.Chart;delete window.Chart;_cjsP=Promise.resolve(false);const host=document.querySelector('#app');
   const A={series:[{k:'m0',l:'x'}],cats:[{k:'a',l:'الف'},{k:'b',l:'ب'}],val:(s,c)=>c+1,mlabels:['x']};host.replaceChildren(h('div',{},...vizHBar(A).filter(Boolean)));await new Promise(r=>setTimeout(r,300));
   const n=host.querySelectorAll('svg').length;window.Chart=C;_cjsP=null;return n;});
 ok(fb>0,'SVG fallback when Chart.js unavailable');
 // home dashboard
 await pg.evaluate(()=>{location.hash='#/x';location.hash='#/';});await pg.waitForTimeout(1500);
 const home=await pg.evaluate(()=>[...document.querySelectorAll('.hv-card .cjs')].map(w=>w._chart?{t:w._chart.config.type,ds:w._chart.data.datasets.length,n:w._chart.data.labels.length}:null));
 console.log('home',JSON.stringify(home));ok(home.length===3&&home.every(Boolean),'home: 3 Chart.js charts (2 bars + donut)');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/cjs_home_${LANG}${THEME?'_d':''}_${VW}.png`});
 // theme switch rebuilds with new colors
 const before=await pg.evaluate(()=>document.querySelector('.hv-card .cjs')._chart.data.datasets[0].backgroundColor);
 await pg.evaluate(()=>{DB.set('settings',{...DB.get('settings',{}),theme:DB.get('settings',{}).theme==='تیره'?'روشن':'تیره'});applySettings();});await pg.waitForTimeout(500);
 const after=await pg.evaluate(()=>document.querySelector('.hv-card .cjs')._chart.data.datasets[0].backgroundColor);
 console.log('theme colors',before,after);ok(before!==after,'theme switch recolors charts');
 ok(!(await pg.evaluate(()=>document.body.scrollWidth>innerWidth+2)),'no horizontal overflow');
 console.log('errs',errs);await b.close();app.close();})();
