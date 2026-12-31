// 1.191.0: نمودار ERD روی بوم طراحی فرایند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error'&&!/Failed to load/.test(m.text()))errs.push(m.text());});pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{const T=(id,label)=>({id,label,type:'text'});DB.set('forms',[
   {id:'c',title:'مشتری',fields:[{id:'no',label:'کد',type:'number',key:true,auto:true},T('nm','نام')]},
   {id:'o',title:'سفارش',fields:[T('d','تاریخ'),{id:'cu',label:'مشتری',type:'lookup',subformId:'c'},{id:'it',label:'اقلام',type:'subform',subformId:'i'}]},
   {id:'i',title:'قلم سفارش',fields:[T('p','کالا'),{id:'par',label:'قلم پدر',type:'lookup',subformId:'i'}]},
   {id:'z',title:'تنها',fields:[T('x','متن')]}]);location.hash='#/forms';});
 await pg.waitForTimeout(600);await pg.click('.erd-open');await pg.waitForSelector('.erd-canvas .djs-connection');await pg.waitForTimeout(400);
 const n=s=>pg.locator(s).count();
 ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===4&&await n('.erd-canvas .djs-connection')===3,'4 tables, 3 relations');
 ok(await n('.erd-canvas .djs-connection.erd-sub')===1,'subform relation is dashed');
 ok(await n('.erd-canvas .djs-palette .entry')===3,'hand, lasso and space tools only');
 const shot=async k=>pg.screenshot({path:(process.env.SHOTS||'/tmp')+'/erd-'+k+'.png'});await shot(1);
 const rect=id=>pg.locator(`.erd-canvas [data-element-id="${id}"] .erd-frame`).boundingBox();
 const pathOf=id=>pg.evaluate(id=>JSON.stringify(window.__erd.get('elementRegistry').get(id).waypoints.map(p=>[Math.round(p.x),Math.round(p.y)])),id);
 const drag=async(x,y,dx,dy)=>{await pg.mouse.move(x,y);await pg.mouse.down();await pg.mouse.move(x+dx/2,y+dy/2,{steps:6});await pg.mouse.move(x+dx,y+dy,{steps:6});await pg.mouse.up();await pg.waitForTimeout(250);};
 // جابه‌جایی جدول از بدنه (نه فقط سربرگ) و دنبال کردن فلش‌ها
 const a=await rect('erdT1'),p0=await pathOf('erdE0');await drag(a.x+a.width/2,a.y+a.height-12,60,220);
 const a1=await rect('erdT1');ok(Math.abs(a1.y-a.y-220)<12&&Math.abs(a1.x-a.x-60)<12,'table moves by dragging anywhere '+JSON.stringify([a1.x-a.x,a1.y-a.y]));
 ok(await pathOf('erdE0')!==p0,'relation follows the table');await shot(2);
 // ابتدای فلش روی لبهٔ کناری مبدأ، سر آن روی یکی از چهار لبهٔ مقصد
 const ends=()=>pg.evaluate(()=>[...document.querySelectorAll('.erd-canvas .djs-connection')].map(g=>{const reg=window.__erd.get('elementRegistry'),c=reg.get(g.dataset.elementId),w=c.waypoints,near=(a,b)=>Math.abs(a-b)<1.5,a=c.source,b=c.target,p=w[0],q=w[w.length-1],within=(v,l,h)=>v>l-1&&v<h+1;
   return (near(p.x,a.x)||near(p.x,a.x+a.width))&&within(p.y,a.y,a.y+a.height)&&(((near(q.x,b.x)||near(q.x,b.x+b.width))&&within(q.y,b.y,b.y+b.height))||((near(q.y,b.y)||near(q.y,b.y+b.height))&&within(q.x,b.x,b.x+b.width)));}));
 ok((await ends()).every(Boolean),'arrow ends stay on the table borders');
 await pg.keyboard.press('Control+z');await pg.waitForTimeout(250);ok(Math.abs((await rect('erdT1')).y-a.y)<2,'undo restores the move');
 await pg.click('.dlg button:has-text("بازگردانی")');await pg.waitForTimeout(250);ok(Math.abs((await rect('erdT1')).y-a1.y)<2,'redo');
 // کشیدن زمینه = جابه‌جایی صفحه
 const box=await pg.locator('.erd-canvas').boundingBox(),z0=await rect('erdT0');await pg.click('.erd-canvas .djs-palette .bpmn-icon-hand-tool');await drag(box.x+box.width-30,box.y+box.height-60,-90,-40);
 const z1=await rect('erdT0');ok(Math.abs(z1.x-z0.x+90)<4&&Math.abs(z1.y-z0.y+40)<4,'hand tool pans the canvas '+JSON.stringify([z1.x-z0.x,z1.y-z0.y]));
 // حذف و اتصال مجاز نیست
 const t=await rect('erdT0');await pg.mouse.click(t.x+t.width/2,t.y+t.height-8);await pg.keyboard.press('Delete');await pg.waitForTimeout(200);ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===4,'Delete does not remove a table');
 ok((await pg.textContent('.dlg .erd-panel')).includes('کد'),'row click shows details');
 // کشیدن قطعه‌های افقی و عمودی و سر فلش
 const fresh=async()=>{await pg.click('.dlg button:has-text("چیدمان خودکار")');await pg.waitForTimeout(500);};
 const info=id=>pg.evaluate(id=>{const reg=window.__erd.get('elementRegistry'),c=reg.get(id),R=s=>({x:s.x,y:s.y,width:s.width,height:s.height});return {w:c.waypoints.map(p=>({x:p.x,y:p.y})),s:R(c.source),t:R(c.target)};},id);
 const scr=p=>pg.evaluate(p=>{const v=window.__erd.get('canvas').viewbox(),r=document.querySelector('.erd-canvas .djs-container').getBoundingClientRect();return {x:(p.x-v.x)*v.scale+r.left,y:(p.y-v.y)*v.scale+r.top,k:v.scale};},p);
 // فلش انتخاب می‌شود تا دستگیره‌هایش روی خط‌های هم‌پوشان قرار بگیرند
 const pull=async(id,p,dx,dy)=>{await pg.evaluate(id=>window.__erd.get('selection').select(window.__erd.get('elementRegistry').get(id)),id);const q=await scr(p);await pg.mouse.move(q.x,q.y);await pg.waitForTimeout(200);await drag(q.x,q.y,dx*q.k,dy*q.k);return info(id);};
 const orth=w=>w.slice(1).every((p,i)=>Math.abs(p.x-w[i].x)<1.5||Math.abs(p.y-w[i].y)<1.5);
 const locked=(r,y)=>Math.abs(r.w[0].y-y)<1.5&&(Math.abs(r.w[0].x-r.s.x)<1.5||Math.abs(r.w[0].x-r.s.x-r.s.width)<1.5);
 for(const id of ['erdE0','erdE1','erdE2']){
  await fresh();let r=await info(id);const y0=r.w[0].y,N=r.w.length;
  for(let k=0;k<N-1;k++){
   await fresh();r=await info(id);const a=r.w[k],b=r.w[k+1],hor=Math.abs(a.y-b.y)<1,m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   if(Math.hypot(a.x-b.x,a.y-b.y)<24)continue;
   const z=await pull(id,m,hor?0:45,hor?45:0),moved=z.w.slice(1).some((p,i)=>hor?Math.abs(p.y-z.w[i].y)<1&&Math.abs(p.y-m.y-45)<8:Math.abs(p.x-z.w[i].x)<1&&Math.abs(p.x-m.x-45)<8);
   // قطعهٔ عمودی وارد خود جدول نمی‌شود
   const inside=!hor&&[z.s,z.t].some(t=>m.x+45>t.x-22&&m.x+45<t.x+t.width+22);
   ok((moved||inside)&&orth(z.w)&&locked(z,y0)&&(await ends()).every(Boolean),id+' '+(hor?'horizontal':'vertical')+' segment '+k+' drags '+(hor?'vertically':'horizontally')+' '+JSON.stringify([[m.x,m.y],z.w.map(p=>[Math.round(p.x),Math.round(p.y)])]));
  }
 }
 // سر فلش: هر جای جدول مقصد
 for(const [name,fx,fy] of [['top',.5,.03],['bottom',.4,.97],['left',.03,.7],['right',.97,.6]]){
  await fresh();let r=await info('erdE0');const e=r.w[r.w.length-1],to={x:r.t.x+r.t.width*fx,y:r.t.y+r.t.height*fy};
  const q=await scr(e);await pg.mouse.click(q.x-30*q.k,q.y);await pg.waitForTimeout(250);
  r=await info('erdE0');const q2=await scr(r.w[r.w.length-1]),q3=await scr(to);
  await pg.mouse.move(q2.x,q2.y);await pg.waitForTimeout(250);await drag(q2.x,q2.y,q3.x-q2.x,q3.y-q2.y);
  const z=await info('erdE0'),g=z.w[z.w.length-1],T=z.t;
  const hit=name==='top'?Math.abs(g.y-T.y)<1.5&&Math.abs(g.x-to.x)<8:name==='bottom'?Math.abs(g.y-T.y-T.height)<1.5&&Math.abs(g.x-to.x)<8:name==='left'?Math.abs(g.x-T.x)<1.5&&Math.abs(g.y-to.y)<8:Math.abs(g.x-T.x-T.width)<1.5&&Math.abs(g.y-to.y)<8;
  ok(hit&&orth(z.w)&&locked(z,r.w[0].y),'arrow head goes to the '+name+' side '+JSON.stringify(z.w.map(p=>[Math.round(p.x),Math.round(p.y)])));
  ok(await n('.erd-canvas .djs-connection')===3&&await n('.erd-canvas .djs-updating, .erd-canvas .djs-dragger, .erd-canvas .djs-connection-preview, .erd-canvas .djs-element.djs-dragging')===0,'no leftover drag preview after '+name);
  await shot('head-'+name);
  ok(z.w.slice(1).every((p,i)=>{const o=z.w[i],x=(o.x+p.x)/2,y=(o.y+p.y)/2;return !(x>T.x+2&&x<T.x+T.width-2&&y>T.y+2&&y<T.y+T.height-2);}),'path does not cross the target table ('+name+')');
  if(name==='top'){const b0=g.x-T.x,b=await rect('erdT0');await drag(b.x+b.width/2,b.y+b.height-10,-30,50);const y=await info('erdE0'),h=y.w[y.w.length-1];ok(Math.abs(h.y-y.t.y)<1.5&&Math.abs(h.x-y.t.x-b0)<3&&orth(y.w),'head keeps its place when the target table moves');}
 }
 // ابتدای فلش قفل است
 await fresh();{let r=await info('erdE0');const y0=r.w[0].y,q=await scr(r.w[0]);await pg.mouse.click(q.x+20*(r.w[1].x>r.w[0].x?1:-1)*q.k,q.y);await pg.waitForTimeout(250);await drag(q.x,q.y,60,90);r=await info('erdE0');ok(locked(r,y0),'arrow start stays on its field row');}
 const kept=await rect('erdT1'),keptPath=await pathOf('erdE0');await pg.click('.dlg button:has-text("ذخیرهٔ چیدمان")');
 await pg.click('.dlg .dlg-head .icon-btn');await pg.click('.erd-open');await pg.waitForSelector('.erd-canvas .djs-connection');await pg.waitForTimeout(400);
 ok(await pathOf('erdE0')===keptPath,'saved layout restores relation path');
 // پنهان کردن جدول و بازگرداندن
 const h2=await rect('erdT3');await pg.mouse.click(h2.x+10,h2.y+10);await pg.waitForTimeout(500);ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===3,'minus hides a table');
 await pg.click('.dlg button:has-text("بازگرداندن همه")');await pg.waitForTimeout(500);ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===4,'restore all');
 await pg.click('.dlg button:has-text("تمام‌صفحه")');await pg.waitForTimeout(300);await pg.click('.dlg button:has-text("چیدمان خودکار")');await pg.waitForTimeout(500);await shot(4);
 console.log('errs',errs);ok(!errs.length,'no errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
