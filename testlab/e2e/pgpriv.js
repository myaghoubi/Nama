// 1.142.0: صفحهٔ پورتال فقط برای کاربر واردشده/نقش، بررسی مبلغ سفارش هنگام دریافت، فونت همراه zip و بستهٔ سیستم
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOT=process.env.SHOT||'';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),base=`http://localhost:${app.address().port}/`,errs=[];
 const open=async()=>{const cx=await b.newContext({viewport:{width:420,height:880},serviceWorkers:'block'});await cx.route('**/rest/v1/**',r=>r.abort());await cx.route('**/fonts.googleapis.com/**',r=>r.abort());const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(base);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);return pg;};
 const A=await open(),J=(f,a)=>A.evaluate(f,a);
 await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   DB.set('roles',[{id:'r1',name:'مدیر کل',perms:PERMS.map(p=>p[0])},{id:'r2',name:'فروش',perms:['records']},{id:'r3',name:'انبار',perms:['records']}]);
   DB.set('users',[['u0','مدیر','مدیر کل'],['u2','علی','فروش'],['u3','سارا','انبار']].map(([id,name,r])=>({id,name,username:id,roles:[r],active:true,hash:'x',salt:'y'})));
   Store.forms=[{id:'kala',title:'کالا',fields:[{id:'n',label:'نام',type:'text'},{id:'p',label:'قیمت',type:'money',unit:'t'}]},{id:'ord',title:'سفارش',fields:[{id:'nm',label:'نام خریدار',type:'text'},{id:'w',label:'مسئول',type:'user'},{id:'cu',label:'مشتری',type:'lookup',subformId:'kala'}]}];
   setRecords('kala',[{id:'k1',createdAt:1,data:{n:'میز',p:1000}},{id:'k2',createdAt:2,data:{n:'صندلی',p:500}}]);
   const P=(id,title,blocks,o)=>({id,title,blocks,layout:blocks.map(x=>({t:'f',id:x.id})),...o});
   DB.set('portal',[P('p1','خانه',[{id:'a',t:'text',text:'سلام همه'},{id:'l',t:'link',pageId:'p2',label:'بخش کارکنان'},{id:'c',t:'cart',orderForm:'ord'},{id:'r',t:'recs',formId:'kala'}],{home:true}),P('p2','کارکنان',[{id:'s',t:'text',text:'STAFFONLY'},{id:'sr',t:'recs',formId:'ord'}],{priv:'login'}),P('p3','فروش',[{id:'s3',t:'text',text:'SALESONLY'}],{priv:['فروش']})]);
   pgCartEnsure(portalPages()[0].blocks.find(x=>x.t==='cart'));orgPut({id:'o1',name:'س',dev:'d',tok:'t'});ORG_ID='o1';});
 // ۱) انتشار
 const S=await J(()=>pgSnapPages(portalPages())),raw=JSON.stringify(S);ok(!/STAFFONLY|SALESONLY/.test(raw)&&!S.find(p=>p.id==='__pub').pub.recs.ord,'content and records of a sign-in page are not published');ok(S.find(p=>p.id==='p2').title==='کارکنان'&&S.find(p=>p.id==='p2').priv==='login'&&!/"فروش"\]/.test(raw),'only its title is published, without role names');
 const V=await open();await V.evaluate(s=>{dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return JSON.parse(JSON.stringify(s));if(fn==='fb_portal_submit'){window.SENT=a;return {ok:true};}throw new Error('x');};location.hash='#/o1/p2';},S);await V.waitForSelector('.pg-privmsg');
 ok(/فقط برای کاربران/.test(await V.textContent('.pg-privmsg'))&&await V.locator('.pg-privmsg a[href="#/login"]').count()===1,'visitor sees a sign-in message');if(SHOT)await V.screenshot({path:SHOT+'/priv.png'});
 // ۲) روی دستگاه سازمان
 const see=(u,p)=>J(async([u,p])=>{DB.set('auth',{on:true});if(u)setSession(u);else clearSession&&clearSession();const d=document.createElement('div');d.append(portalRenderPage(portalPage(p),{pages:portalPages()}));return /STAFFONLY|SALESONLY/.test(d.textContent);},[u,p]);
 await J(()=>{if(typeof clearSession!=='function')window.clearSession=()=>{['localStorage','sessionStorage'].forEach(s=>Object.keys(window[s]).filter(k=>/session/i.test(k)&&/^fb/.test(k)).forEach(k=>window[s].removeItem(k)));};});
 const R={};for(const u of ['','u0','u2','u3'])for(const p of ['p2','p3'])R[(u||'-')+p]=await see(u,p);console.log(JSON.stringify(R));
 ok(!R['-p2']&&!R['-p3'],'not signed in on the organisation device: hidden');ok(R.u2p2&&R.u3p2&&R.u2p3&&!R.u3p3,'signed-in users see it; role pages only for that role');ok(R.u0p3,'administrator sees every page');
 await J(()=>{DB.set('auth',{on:false});location.hash='#/portal';setTimeout(()=>portalDesigner(portalPages()[0],[]),300);});await A.waitForSelector('.pg-privsel',{state:'attached'});
 await J(()=>{const s=document.querySelector('.pg-privsel');s.value='roles';s.dispatchEvent(new Event('change'));const c=[...document.querySelectorAll('.pg-privroles input')].find(x=>x.value==='انبار');c.click();});await A.waitForTimeout(300);ok(await J(()=>JSON.stringify(portalPages()[0].priv))==='["انبار"]','access is set in the page designer');
 await J(()=>{const P=portalPages();delete P[0].priv;portalSave(P);});
 // ۳) سفارش
 await V.evaluate(()=>{location.hash='#/o1';});await V.waitForSelector('.pg-cart-add');await V.locator('.pg-cart-add').first().click();await V.locator('.pg-cart-b').first().click();await V.click('dialog[open] .pg-cart-go');await V.locator('dialog[open] .form-fields input').first().fill('رضا');await V.click('dialog[open] .pg-order-ok');await V.waitForFunction(()=>window.SENT);
 const sent=await V.evaluate(()=>SENT.data);ok(/^kala\/k/.test(sent.cart_items[0]._k),'order carries the item id');
 const pull=(rows)=>J(async rows=>{dirRpc=async fn=>fn==='fb_portal_inbox_take_dev'?rows:fn==='fb_portal_inbox_ack_dev'?1:null;await portalInboxPull(true);return rows.map(r=>recordsOf('ord').find(x=>x.id==='pi-'+r.id));},rows);
 const it=(k,p,q,t)=>({_k:k,title:t||'x',price:p,qty:q}),row=(id,items,total,o)=>({id,form:'ord',at:new Date().toISOString(),data:{nm:'رضا',cart_items:items,cart_total:total,...o}});
 const X=await pull([{id:'a',form:'ord',at:new Date().toISOString(),data:sent},row('b',[it('kala/k1',1,2,'هک')],2,{w:'u0',cu:{_rid:'k1',n:'z'},zz:5}),row('c',[it('kala/k9',70,1,'حذف‌شده'),it('kala/k2',500,-3)],100)]);console.log(JSON.stringify(X.map(x=>[x.data,x.chk])));
 ok(X[0].chk.ok===true,'honest order is confirmed');ok(X[1].data.cart_items[0].price===1000&&X[1].data.cart_items[0].title==='میز'&&X[1].data.cart_total===2000&&X[1].chk.ok===false&&X[1].chk.sent===2&&X[1].chk.real===2000,'forged price replaced by the real one and reported');
 ok(!('w' in X[1].data)&&!('cu' in X[1].data)&&!('zz' in X[1].data),'fields a visitor cannot fill are ignored');ok(X[2].chk.un===true&&X[2].chk.rows.some(r=>r.why==='gone')&&X[2].data.cart_items[1].qty===1&&X[2].data.cart_total===570,'missing item is reported; quantity cannot be negative');
 await J(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/fill/ord/pi-b';});await A.waitForSelector('.pg-chk.bad');ok(/2,000|۲,۰۰۰/.test(await A.textContent('.pg-chk.bad')),'warning on the order record');if(SHOT)await A.screenshot({path:SHOT+'/order.png'});
 // ۴) فونت
 const F=await J(async()=>{const data='data:font/woff;base64,'+btoa('wOFF'+'x'.repeat(900));DB.set('fonts',[{id:'f1',fam:'خط آزمون',w:'400',fmt:'woff',data,size:900,at:1},{id:'f2',fam:'بی‌استفاده',w:'400',fmt:'woff',data,size:900,at:1}]);
   const P=portalPages();P[0].bg={font:'خط آزمون'};portalSave(P);DB.set('cards',[{id:'cc',name:'ک',src:{type:'form',id:'kala'},items:[{id:'i',type:'val',fid:'n'}],st:{font:'خط آزمون'}}]);Store.forms=Store.forms.map(f=>f.id==='kala'?{...f,sys:'sX'}:f);DB.set('syscustom',[{id:'sX',name:'س',custom:true}]);
   const z=await portalExportZip(['p1']),sy=sysPkgBuild({id:'sX',name:'س',custom:true},false).pkg.fonts.map(x=>x.fam);DB.set('fonts',[]);const pk=await portalImportParse(z);portalImportApply(pk,['p1'],'replace');const a=DB.get('fonts',[]).map(x=>x.fam+x.data.length);portalImportApply(pk,['p1'],'replace');return {a,n:DB.get('fonts',[]).length,sy,same:DB.get('fonts',[])[0].data===data,bad:fontAddPkg([{fam:'a";}',data},{fam:'ok2',data:'data:text/html;base64,<x>'}])};});
 ok(F.a.length===1&&F.n===1&&F.same&&/خط آزمون/.test(F.a[0]),'only the used font travels in the portal zip and is added once');ok(F.sy.join()==='خط آزمون','fonts of cards and templates travel in the system package');ok(F.bad===0,'broken font entries are rejected');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
