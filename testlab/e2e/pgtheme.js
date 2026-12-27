// روشنایی پورتال و بوم شبیه پیش‌نمایش (1.151.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),cx=await b.newContext({viewport:{width:1400,height:1100},serviceWorkers:'block',colorScheme:'dark'}),pg=await cx.newPage(),errs=[];pg.setDefaultTimeout(12000);pg.on('pageerror',e=>errs.push(String(e.stack||e)));await cx.route(/googleapis|supabase/,r=>r.abort());
 const J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),rd=()=>pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.goto(`http://localhost:${app.address().port}/`);await rd();
 await J(()=>{DB.set('auth',{on:false});DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});
  const T=(id,text,st)=>({id,t:'text',text,...(st?{st}:{})});
  DB.set('portal',[{id:'home',title:'خانه',home:true,blocks:[T('a','در ستون رنگی'),T('b','رنگ خودش',{bg:'#ffff00',pad:12,rad:10}),T('c','در ردیف'),{id:'m',t:'menu',items:[{label:'یک',url:'https://a.ir'}]},T('d','در پنل'),T('e','ساده')],
   layout:[{t:'band',inner:'page',st:{bg:'#114488',fg:'#ffffff',pad:10},items:[{t:'f',id:'c'},{t:'f',id:'m'}]},{t:'row',st:{bg:'#ccffcc',pad:8},cols:[{w:6,wt:6,wm:12,st:{bg:'#ffcccc',pad:14,rad:12},items:[{t:'f',id:'a'},{t:'f',id:'b'},{t:'panel',title:'پنل',items:[{t:'f',id:'d'}]}]},{w:6,wt:6,wm:12,items:[{t:'f',id:'e'}]}]}]},
   {id:'two',title:'دوم',blocks:[T('z','متن')],layout:[{t:'f',id:'z'}]}]);});
 await pg.reload();await rd();await W(500);
 const th=()=>J(()=>document.documentElement.dataset.theme),bgOf=s=>J(s=>getComputedStyle(document.querySelector(s)).backgroundColor,s);
 // بوم
 await J(()=>portalDesigner(portalPage('home'),[]));await W(500);await pg.screenshot({path:SH+'/pgth-canvas.png'});
 let r=await J(()=>{const L=e=>{const x=e&&[...e.children].find(c=>c.classList.contains('pg-bgl'));return x?getComputedStyle(x).backgroundColor:'';},q=s=>document.querySelector('.pg-cv '+s),up=(id)=>document.querySelector(`.pg-cv .fd-blk[data-id=${id}]`);
  return {band:L(q('.fd-bandbox')),row:L(q('.fd-row.fl-row')),col:L(q('.fl-col>.fd-zone')),own:L(up('b')&&up('b').querySelector('.pg-hasbg')),blk:getComputedStyle(up('a')).backgroundColor,panel:getComputedStyle(q('.fl-panel')).backgroundColor,fg:getComputedStyle(up('c').querySelector('.fd-inline')).color,cv:document.querySelector('.pg-cv').dataset.pgt,bg:getComputedStyle(document.querySelector('.pg-cv')).backgroundColor,app:document.documentElement.dataset.theme};});
 const Z='rgba(0, 0, 0, 0)';ok(r.band==='rgb(17, 68, 136)'&&r.row==='rgb(204, 255, 204)'&&r.col==='rgb(255, 204, 204)'&&r.own==='rgb(255, 255, 0)'&&r.blk===Z&&r.panel===Z&&r.fg==='rgb(255, 255, 255)','canvas shows row, column and band backgrounds; inner items are transparent unless they have their own',r);
 ok(r.cv==='light'&&r.bg==='rgb(244, 245, 250)'&&r.app==='dark','canvas uses the portal brightness while the app is dark',r);
 await pg.click('.fd-cleanbtn');await W(200);ok(await pg.locator('.pg-cv .fd-bar:visible').count()===0,'clean view hides the bars');await pg.screenshot({path:SH+'/pgth-clean.png'});await pg.locator('.pg-cv .fd-panel .fl-ptitle').click();ok(await pg.locator('.pg-cv .fd-bar:visible').count()===1,'only the selected item shows its bar');await pg.click('.fd-cleanbtn');
 // محتوای تازه
 await pg.click('.fd-pi[data-k=theme]');await W(200);await pg.selectOption('dialog[open] [data-k=def]','dark').catch(()=>{});await pg.locator('dialog[open] .btn.primary').click();await W(300);
 r=await J(()=>({b:portalPage('home').blocks.find(x=>x.t==='theme'),cv:document.querySelector('.pg-cv').dataset.pgt,vis:pgThemeDef(portalPages())}));ok(r.b&&r.b.def==='dark'&&r.cv==='dark'&&r.vis.sw,'«brightness» item sets the portal default; canvas follows at once',r);
 await pg.click('.pg-design-bar .btn:last-child');await W(300);ok(await J(()=>document.querySelector('.pg-pvframe').dataset.pgt)==='dark','preview uses it too');await pg.click('.pg-pvframe .pg-theme');ok(await J(()=>document.querySelector('.pg-pvframe').dataset.pgt+document.documentElement.dataset.theme)==='lightdark','switch inside the preview changes only the preview');await J(()=>document.querySelector('dialog[open]').close());
 // نمای عمومی؛ برنامه روشن، پورتال تیره
 await J(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'روشن'});applySettings();location.hash='#/site';});await W(600);ok(await th()==='dark','public portal is dark while the app is light');await pg.screenshot({path:SH+'/pgth-pub.png'});
 r=await J(()=>{const m=document.querySelector('[data-b=m]'),o=document.querySelector('[data-b=b]');return [m.classList.contains('pg-clear'),o.classList.contains('pg-hasbg'),document.querySelector('[data-b=e]').classList.contains('pg-clear')];});ok(r.every(Boolean),'public view: inner content lets the parent background through',r);
 r=await J(()=>['a','b','e','c'].map(i=>getComputedStyle(document.querySelector(`[data-b=${i}]`).firstElementChild).color));ok(r.slice(0,3).every(x=>x==='rgb(31, 36, 48)')&&r[3]==='rgb(255, 255, 255)','text stays readable on light backgrounds in the dark portal',r);
 await J(()=>applySettings());ok(await th()==='dark','settings sync does not reset the open portal');
 await pg.click('.pg-theme');ok(await th()==='light','visitor switches');await J(()=>{location.hash='#/site/two';});await W(400);ok(await th()==='light','choice stays on other pages');await J(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});});await J(()=>{location.hash='#/forms';});await W(400);ok(await th()==='dark','leaving the portal restores the app theme');
 await pg.goto(`http://localhost:${app.address().port}/#/site`);await pg.reload();await rd();await W(500);ok(await th()==='light','visitor choice survives reload');
 // یک پیش‌فرض برای همه
 r=await J(()=>{const a=portalPages();a[1].blocks.push({id:'t2',t:'theme',def:'dark',look:'none'});a[1].layout.push({t:'f',id:'t2'});portalSave(a);const b={...a[0].blocks.find(x=>x.t==='theme'),def:'auto',look:'none'};pgThemeSpread(b,'home');const A=portalPages();A[0].blocks[A[0].blocks.findIndex(x=>x.t==='theme')]=b;portalSave(A);return [portalPage('two').blocks.find(x=>x.t==='theme').def,JSON.stringify(pgThemeDef(portalPages())),pgThemeNow(portalPages(),portalOrgId())];});
 ok(r[0]==='auto'&&/"sw":false/.test(r[1])&&r[2]==='dark','one default for the whole portal; without a button the old visitor choice is ignored',r);
 await J(()=>{location.hash='#/site/two';});await W(400);ok(await pg.locator('[data-b=t2]').count()===0,'«no button» leaves no gap in the page');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
