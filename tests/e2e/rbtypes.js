const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',THEME=process.env.THEME||'';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:1280,height:1000}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(([l,t])=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);if(t)DB.set('settings',{...DB.get('settings',{}),theme:t});},[LANG,THEME]);await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='res');DEMO_QUIET=true;await installSystem(sy);await demoInstall(sy,()=>{});});
 // build a rich report: base form with most records, dim = created month, dim2 = a select field, measures count x3
 const R=await pg.evaluate(()=>{const f=[...Store.forms].sort((a,b)=>(Store.records[b.id]||[]).length-(Store.records[a.id]||[]).length)[0];
   const rep={...rbNew(),base:f.id,title:'آزمون'};const cols=rbAllCols(rbSources(rep));const run=rbRun(rep);
   const sel=cols.filter(c=>['select','radio'].includes(c.type)).map(c=>({c,n:new Set(run.rows.map(r=>r[c.key])).size})).filter(x=>x.n>=2&&x.n<=6);
   const cr=cols.find(c=>c.type==='created');const nums=cols.filter(c=>rbIsNum(c));
   rep.dims=[{col:(sel[0]||{c:cr}).c.key,bucket:''}];if(sel[1])rep.dims.push({col:sel[1].c.key,bucket:''});
   window.__rep=rep;return {form:f.title,n:(Store.records[f.id]||[]).length,dims:rep.dims.map(d=>d.col),sel:sel.length,nums:nums.length};});
 console.log(R);
 const render=(chart,co,extra)=>pg.evaluate(async([chart,co,extra])=>{const rep={...__rep,chart,co,...(extra||{})};if(extra&&extra.oneDim)rep.dims=rep.dims.slice(0,1);
   const host=document.querySelector('#app');host.replaceChildren(h('div',{class:'card',style:'max-width:760px;margin:12px'},h('h3',{},chart),reportBody(rep)));
   for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,50));const w=host.querySelector('.cjs');if(w&&w._chart)break;}
   const w=host.querySelector('.cjs'),c=w&&w._chart,note=host.querySelector('.empty');
   return c?{type:c.config.type,ds:c.data.datasets.length,types:[...new Set(c.data.datasets.map(d=>d.type||c.config.type))].join('+'),n:c.data.labels?c.data.labels.length:c.data.datasets[0].data.length,
     opt:{idx:c.options.indexAxis,stackX:!!(c.options.scales.x&&c.options.scales.x.stacked),ylog:c.options.scales.y&&c.options.scales.y.type,circ:c.options.circumference,legend:c.options.plugins.legend.display,pos:c.options.plugins.legend.position,stepped:c.data.datasets[0].stepped,tension:c.data.datasets[0].tension,ps:c.data.datasets[0].pointStyle,dash:(c.data.datasets[0].borderDash||[]).length,br:c.data.datasets[0].borderRadius,fill:c.data.datasets[0].fill},
     htmlLeg:!!host.querySelector('.viz-leg,.viz-pleg'),svg:host.querySelectorAll('.viz svg').length}:{none:true,note:note&&note.textContent};},[chart,co,extra]);
 const cases=[
  ['bar',{},null,r=>r.type==='bar'&&r.ds>=1],
  ['stack',{labels:true},null,r=>r.opt.stackX&&r.ds>=2],
  ['stack100',{},null,r=>r.opt.stackX],
  ['hbar',{radius:10},null,r=>r.opt.idx==='y'&&r.opt.br===10],
  ['hstack',{legend:'bottom'},null,r=>r.opt.idx==='y'&&r.opt.stackX&&r.opt.legend&&r.opt.pos==='bottom'&&!r.htmlLeg],
  ['combo',{},null,r=>r.types.includes('bar')&&r.types.includes('line')],
  ['line',{smooth:true,point:'star',dash:true,scale:'logarithmic'},null,r=>r.type==='bar'&&r.types==='line'&&r.opt.tension===.4&&r.opt.ps==='star'&&r.opt.dash&&r.opt.ylog==='logarithmic'],
  ['step',{},null,r=>r.opt.stepped==='middle'],
  ['area',{},null,r=>r.opt.fill==='origin'],
  ['stackArea',{},null,r=>r.ds>=2],
  ['pie',{labels:true},{oneDim:1},r=>r.type==='pie'&&r.htmlLeg],
  ['donut',{},{oneDim:1},r=>r.type==='doughnut'],
  ['semi',{},{oneDim:1},r=>r.type==='doughnut'&&r.opt.circ===180],
  ['rings',{},null,r=>r.type==='doughnut'&&r.ds>=2],
  ['polar',{legend:'right'},{oneDim:1},r=>r.type==='polarArea'&&r.opt.legend],
  ['radar',{fill:false},null,r=>r.type==='radar'&&r.opt.fill===false],
  ['bubble',{labels:true},{oneDim:1,measures:[{agg:'count'},{agg:'count'},{agg:'count'}]},r=>r.type==='bubble'],
  ['scatter',{point:'triangle'},{oneDim:1,measures:[{agg:'count'},{agg:'count'}]},r=>r.type==='scatter'&&r.opt.ps==='triangle'],
  ['bar',{perPoint:true,anim:'delay',grid:false},{oneDim:1},r=>r.type==='bar'&&!r.htmlLeg],
 ];
 for(const [t,co,ex,chk] of cases){const r=await render(t,co,ex);const good=!r.none&&chk(r)&&!r.svg;ok(good,`${t} ${JSON.stringify(co)} → ${r.none?'NONE '+r.note:r.type+' ['+r.types+'] ds='+r.ds+' n='+r.n}`);if(!good)console.log(JSON.stringify(r));
   await pg.waitForTimeout(t==='bar'&&co.anim==='delay'?900:350);await pg.locator('#app .card').first().screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/rbt_${t}${Object.keys(co).length?'_o':''}_${LANG}${THEME?'_d':''}.png`});}
 // builder UI: types grouped + options change preview + save persists co
 await pg.evaluate(()=>{const r={...__rep,title:'گزارش آزمون',chart:'bar'};upsert('reports',r);window.__rid=r.id;location.hash='#/report/'+r.id;});await pg.waitForTimeout(1200);
 const groups=await pg.locator('.rb-cgroup').count();ok(groups===5,'chart type groups in builder ('+groups+')');
 await pg.locator('.rb-charts label',{hasText:LANG==='fa'?'خطی پله‌ای':'Stepped line'}).click();await pg.waitForTimeout(600);
 ok(await pg.locator('.rb-co',{hasText:LANG==='fa'?'تنظیمات نمودار':'Chart options'}).count()===1,'chart options panel shown');
 await pg.locator('.rb-co label',{hasText:LANG==='fa'?'خط‌چین':'Dashed'}).click();await pg.waitForTimeout(700);
 const pv=await pg.evaluate(()=>{const c=document.querySelector('.rb-prev .cjs')._chart;return {st:c.data.datasets[0].stepped,dash:c.data.datasets[0].borderDash};});
 ok(pv.st==='middle'&&pv.dash.length===2,'preview reflects type & option');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/rb_builder_${LANG}.png`,fullPage:false});
 await pg.click('button[aria-label="'+(LANG==='fa'?'ذخیره':'Save')+'"]');await pg.waitForTimeout(800);
 const saved=await pg.evaluate(()=>DB.get('reports',[]).find(r=>r.id===__rid));ok(saved.chart==='step'&&saved.co&&saved.co.dash===true,'saved chart & options');
 // report list icon buttons
 await pg.evaluate(()=>location.hash='#/reports');await pg.waitForTimeout(1200);
 const acts=await pg.evaluate(()=>[...document.querySelectorAll('.rb-acts')].slice(0,1).map(a=>[...a.children].map(x=>({t:x.textContent.trim(),l:x.getAttribute('aria-label'),svg:!!x.querySelector('svg,i')}))));
 console.log(JSON.stringify(acts));ok(acts[0]&&acts[0].length>=3&&acts[0].every(x=>!x.t&&x.l&&x.svg),'report card actions are icon-only with labels');
 await pg.locator('.rb-acts .rb-del').first().click();await pg.waitForTimeout(300);ok(await pg.locator('.del-eff').count()===1,'delete icon opens delete dialog');
 await pg.keyboard.press('Escape');
 await pg.locator('.card',{has:pg.locator('.rb-acts')}).first().screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/rb_card_${LANG}.png`});
 console.log('errs',errs);await b.close();app.close();})();
