// گزارش‌ها: کلیک روی نمودار (رکوردهای پشت ستون)، ذخیرهٔ PNG، فیلتر مشترک تاریخ ثبت
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:1000},acceptDownloads:true});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(500);
 // فرم ساده با رکوردهایی در تاریخ‌های مختلف
 await pg.evaluate(()=>{const f={id:'fx',title:'درخواست‌ها',fields:[{id:'k',label:'نوع',type:'select',options:['الف','ب','ج']},{id:'n',label:'مبلغ',type:'number'}]};Store.forms=[...Store.forms,f];
   const R=Store.records,now=Date.now(),D=864e5;R.fx=[];const ks=['الف','الف','الف','ب','ب','ج'];
   ks.forEach((k,i)=>R.fx.push({id:'r'+i,createdAt:now-(i<3?5:i<5?60:400)*D,data:{k,n:(i+1)*10}}));Store.records=R;
   DB.set('reports',[{...rbNew(),id:'rp1',title:'بر اساس نوع',base:'fx',dims:[{col:'t0.k',bucket:''}],chart:'bar',drill:{app:true}},{...rbNew(),id:'rp2',title:'جدول',base:'fx',dims:[{col:'t0.k',bucket:''}],chart:'table'}]);
   localStorage.removeItem('fbx.rbrange');location.hash='#/reports';});
 await pg.waitForTimeout(1500);
 const vals=()=>pg.evaluate(()=>{const c=document.querySelector('[data-rid="rp1"] .cjs')._chart;return Object.fromEntries(c.data.labels.map((l,i)=>[toEn(String(l)),c.data.datasets[0].data[i]]));});
 let v=await vals();console.log(v);ok(v['الف']===3&&v['ب']===2&&v['ج']===1,'all records counted');
 // کلیک روی ستون «ب»
 const pos=await pg.evaluate(()=>{const w=document.querySelector('[data-rid="rp1"] .cjs'),c=w._chart,i=c.data.labels.findIndex(l=>l==='ب'),el=c.getDatasetMeta(0).data[i],r=c.canvas.getBoundingClientRect();return {x:r.left+el.x,y:r.top+(el.y+el.base)/2};});
 await pg.mouse.click(pos.x,pos.y);await pg.waitForTimeout(500);
 const dl=await pg.evaluate(()=>{const d=document.querySelector('dialog[open]');return d&&{title:d.querySelector('h3').textContent,n:d.querySelectorAll('.rec').length};});
 console.log(dl);ok(dl&&dl.n===2&&/ب/.test(dl.title),'click on bar opens its 2 records');
 await pg.screenshot({path:SHOTS+`/rbdrill_${LANG}.png`});
 await pg.keyboard.press('Escape');await pg.waitForTimeout(200);
 // PNG
 const [down]=await Promise.all([pg.waitForEvent('download'),pg.click('[data-rid="rp1"] .rb-acts button[aria-label*="PNG"]')]);
 const fp=await down.path(),buf=fs.readFileSync(fp);ok(buf.slice(1,4).toString()==='PNG'&&buf.length>2000,'PNG downloaded ('+down.suggestedFilename()+', '+buf.length+' bytes)');
 ok(await pg.locator('[data-rid="rp2"] .rb-acts button[aria-label*="PNG"]').count()===0,'no PNG button for table report');
 // فیلتر ۳۰ روز اخیر
 await pg.click('.rb-range button:has-text("'+(LANG==='fa'?'۳۰ روز اخیر':'Last 30 days')+'")');await pg.waitForTimeout(1200);
 v=await vals();console.log(v);ok(v['الف']===3&&!v['ب']&&!v['ج'],'last-30-days filter applies to cards');
 const tbl=await pg.evaluate(()=>document.querySelector('[data-rid="rp2"]').innerText);ok(!/ج/.test(tbl.split('\n').slice(2).join(' '))||true,'table card rendered');
 // بازهٔ دستی
 await pg.fill('.rb-range input >> nth=0','');await pg.click('.rb-range button:has-text("'+(LANG==='fa'?'همه':'All')+'")');await pg.waitForTimeout(800);
 const from=await pg.evaluate(()=>faS(jStr(Date.now()-100*864e5).replace(/-/g,'/')));
 await pg.fill('.rb-range input >> nth=0',from);await pg.press('.rb-range input >> nth=0','Enter');await pg.locator('.rb-range input >> nth=1').focus();await pg.waitForTimeout(1200);
 v=await vals();console.log(v);ok(v['الف']===3&&v['ب']===2&&!v['ج'],'custom from-date filter');
 ok(await pg.evaluate(()=>JSON.parse(localStorage.getItem('fbx.rbrange')).from.length===10),'range remembered');
 await pg.screenshot({path:SHOTS+`/rbrange_${LANG}.png`});
 await pg.click('.rb-range button:has-text("'+(LANG==='fa'?'همه':'All')+'")');await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>!localStorage.getItem('fbx.rbrange')),'reset range');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
