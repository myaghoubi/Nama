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
 // دو سر فلش روی لبهٔ جدول‌ها
 const ends=()=>pg.evaluate(()=>[...document.querySelectorAll('.erd-canvas .djs-connection')].map(g=>{const reg=window.__erd.get('elementRegistry'),c=reg.get(g.dataset.elementId),w=c.waypoints,on=(p,s)=>(Math.abs(p.x-s.x)<1.5||Math.abs(p.x-s.x-s.width)<1.5)&&p.y>s.y&&p.y<s.y+s.height;return on(w[0],c.source)&&on(w[w.length-1],c.target);}));
 ok((await ends()).every(Boolean),'arrow ends stay on the table borders');
 await pg.keyboard.press('Control+z');await pg.waitForTimeout(250);ok(Math.abs((await rect('erdT1')).y-a.y)<2,'undo restores the move');
 await pg.click('.dlg button:has-text("بازگردانی")');await pg.waitForTimeout(250);ok(Math.abs((await rect('erdT1')).y-a1.y)<2,'redo');
 // کشیدن زمینه = جابه‌جایی صفحه
 const box=await pg.locator('.erd-canvas').boundingBox(),z0=await rect('erdT0');await pg.click('.erd-canvas .djs-palette .bpmn-icon-hand-tool');await drag(box.x+box.width-30,box.y+box.height-60,-90,-40);
 const z1=await rect('erdT0');ok(Math.abs(z1.x-z0.x+90)<4&&Math.abs(z1.y-z0.y+40)<4,'hand tool pans the canvas '+JSON.stringify([z1.x-z0.x,z1.y-z0.y]));
 // حذف و اتصال مجاز نیست
 const t=await rect('erdT0');await pg.mouse.click(t.x+t.width/2,t.y+t.height-8);await pg.keyboard.press('Delete');await pg.waitForTimeout(200);ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===4,'Delete does not remove a table');
 ok((await pg.textContent('.dlg .erd-panel')).includes('کد'),'row click shows details');
 // دستگیرهٔ قطعهٔ فلش و ذخیرهٔ چیدمان
 const mid=await pg.evaluate(()=>{const c=window.__erd.get('elementRegistry').get('erdE0'),w=c.waypoints,v=window.__erd.get('canvas').viewbox(),r=document.querySelector('.erd-canvas .djs-container').getBoundingClientRect();let i=1;for(let k=0;k<w.length-1;k++)if(Math.abs(w[k].x-w[k+1].x)<1){i=k;break;}return {x:(w[i].x-v.x)*v.scale+r.left,y:((w[i].y+w[i+1].y)/2-v.y)*v.scale+r.top};});
 const q0=await pathOf('erdE0');await pg.mouse.move(mid.x,mid.y);await pg.waitForTimeout(200);await drag(mid.x,mid.y,50,0);ok(await pathOf('erdE0')!==q0,'relation segment can be dragged');ok((await ends()).every(Boolean),'ends still attached');await shot(3);
 const kept=await rect('erdT1'),keptPath=await pathOf('erdE0');await pg.click('.dlg button:has-text("ذخیرهٔ چیدمان")');
 await pg.click('.dlg .dlg-head .icon-btn');await pg.click('.erd-open');await pg.waitForSelector('.erd-canvas .djs-connection');await pg.waitForTimeout(400);
 ok(await pathOf('erdE0')===keptPath,'saved layout restores relation path');
 // پنهان کردن جدول و بازگرداندن
 const h2=await rect('erdT3');await pg.mouse.click(h2.x+10,h2.y+10);await pg.waitForTimeout(500);ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===3,'minus hides a table');
 await pg.click('.dlg button:has-text("بازگرداندن همه")');await pg.waitForTimeout(500);ok(await n('.erd-canvas .djs-shape[data-element-id^="erdT"]')===4,'restore all');
 await pg.click('.dlg button:has-text("تمام‌صفحه")');await pg.waitForTimeout(300);await pg.click('.dlg button:has-text("چیدمان خودکار")');await pg.waitForTimeout(500);await shot(4);
 console.log('errs',errs);ok(!errs.length,'no errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
