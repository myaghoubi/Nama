// پورتال عمومی فقط فیلدها و رکوردهای لازم را منتشر می‌کند و نمایش بازدیدکننده همان می‌ماند (1.140.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOT=process.env.SHOT||'';
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:900},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));await ctx.route('**/rest/v1/**',r=>r.abort());await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.waitForTimeout(300);};
 await pg.goto(`http://localhost:${app.address().port}/`);await boot();await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.waitForTimeout(400);await pg.reload();await boot();
 await pg.evaluate(()=>{
   const T=(id,label,type='text',o={})=>({id,label,type,...o});
   Store.forms=[
     {id:'brand',title:'برند',fields:[T('bn','نام برند'),T('bc','کشور'),T('by','سال'),T('bx','محرمانهٔ برند')]},
     {id:'size',title:'اندازه',fields:[T('sz','اندازه'),T('sq','موجودی','number'),T('sx','محرمانهٔ اندازه')]},
     {id:'prod',title:'کالا',fields:[T('nm','نام کالا'),T('cat','دسته','select',{options:['الف','ب']}),T('pr','بها','money',{unit:'toman'}),T('cost','بهای خرید','number'),T('br','برند','lookup',{subformId:'brand'}),T('szs','اندازه‌ها','subform',{subformId:'size',multiple:true}),T('ph','تصویر','file'),T('doc','سند','file'),T('sg','امضا','signature'),T('sup','تأمین‌کننده'),T('url','نشانی','url'),T('col','رنگ')]},
     {id:'news',title:'خبر',fields:['یک','دو','سه','چهار','پنج','شش','هفت','هشت'].map((l,i)=>T('n'+i,'ستون '+l))},
     {id:'ord',title:'سفارش',fields:[T('p','کالا','lookup',{subformId:'prod'}),T('st','وضعیت'),T('amt','مبلغ','number'),T('cu','مشتری'),T('mob','همراه')]},
     {id:'visit',title:'بازدید',fields:[T('vd','نتیجه'),T('vx','یادداشت بازدید')]},
     {id:'buy',title:'ثبت سفارش',fields:[T('who','نام شما'),T('tel','تلفن')]}];
   const im=n=>[{id:'img'+n,name:n+'.png',type:'image/png',size:9}],lk=(id,d)=>({_rid:id,...d});
   const B={b1:{bn:'برند۱',bc:'ژاپن',by:'۱۹۹۰',bx:'SECRET_BRAND'},b2:{bn:'برند۲',bc:'آلمان',by:'۱۹۸۰',bx:'SECRET_BRAND'}};
   setRecords('brand',Object.entries(B).map(([id,data],i)=>({id,createdAt:i+1,data})));
   const P=['میز','صندلی','کمد'].map((nm,i)=>({id:'p'+i,createdAt:100+i,by:'u9',data:{nm,cat:i%2?'ب':'الف',pr:1000*(i+1),cost:777001+i,br:lk('b'+(1+i%2),B['b'+(1+i%2)]),szs:[{sz:'S'+i,sq:3+i,sx:'SECRET_SIZE'}],ph:im(i),doc:im('doc'+i),sg:'data:SECRET_SIGN',sup:'SECRET_SUP',url:'https://ex.com/'+i,col:'SECRET_COL'}}));setRecords('prod',P);
   setRecords('news',[{id:'n1',createdAt:5,data:{n0:'الف۰',n2:'الف۲',n3:'الف۳',n4:'الف۴',n5:'الف۵',n6:'الف۶',n7:'SECRET_NEWS'}},{id:'n2',createdAt:6,data:{n0:'ب۰',n1:'ب۱',n2:'ب۲',n3:'ب۳',n4:'ب۴',n5:'ب۵',n6:'SECRET_NEWS'}}]);
   const O=(id,p,st,amt,c)=>({id,createdAt:200,case:{id:c},data:{p:lk(p,P.find(x=>x.id===p).data),st,amt,cu:'SECRET_CUST',mob:'SECRET_MOB'}});
   setRecords('ord',[O('o1','p0','تأیید',10,'c1'),O('o2','p0','تأیید',5,'c2'),O('o3','p1','رد',99,'c3')]);
   setRecords('visit',[{id:'v1',createdAt:1,case:{id:'c1'},data:{vd:'خوب',vx:'SECRET_VISIT'}},{id:'v3',createdAt:2,case:{id:'c3'},data:{vd:'SECRET_REJ',vx:'SECRET_VISIT'}}]);
   DB.set('reports',[
     {id:'rBr',title:'فروش هر برند',v:2,base:'ord',joins:[{kind:'lookup',from:'t0.p',type:'left'},{kind:'case',from:'t0',form:'visit',type:'left'}],filters:[{col:'t0.st',op:'=',val:'تأیید'}],comb:'and',dims:[],measures:[],cols:['t1.nm','t0.amt','t1.br','t2.vd'],chart:'table'},
     {id:'rCard',title:'سفارش‌های کالا',v:2,base:'ord',joins:[],filters:[],comb:'and',dims:[{col:'t0.st'}],measures:[{agg:'sum',col:'t0.amt'}],cols:[],chart:'table'},
     {id:'rBrand',title:'برندها',v:2,base:'brand',joins:[],filters:[],comb:'and',dims:[],measures:[],cols:['t0.bn'],chart:'table'}]);
   DB.set('filters',[{id:'fl',name:'فیلتر',src:{type:'form',id:'prod'},items:[{key:'cat',ctl:'single'},{key:'br',ctl:'text'}]}]);
   DB.set('cards',[{id:'cP',name:'کالا',src:{type:'form',id:'prod'},items:[{id:'i1',type:'val',fid:'nm'},{id:'i2',type:'img',fid:'ph'},{id:'i3',type:'val',fid:'szs'},{id:'i4',type:'link',lt:'دیدن {f:nm}',dest:'url',url:'{f:url}',params:[]},{id:'i5',type:'rep',rid:'rCard',link:{col:'t0.p',from:'_id'}}]}]);
   orgPut({id:'o1',name:'سازمان',dev:'d1',tok:'t1'});ORG_ID='o1';
   const blocks=[{id:'b1',t:'recs',formId:'prod',cardId:'cP',fltId:'fl',title:'کالاها'},{id:'b2',t:'recs',formId:'news',title:'خبرها'},{id:'b3',t:'report',reportId:'rBr',view:'embed'},{id:'b5',t:'report',reportId:'rBrand',view:'embed'},{id:'b4',t:'cart',orderForm:'buy',all:true}];
   DB.set('portal',[{id:'h',title:'خانه',home:true,blocks,layout:[...blocks.map(x=>({t:'f',id:x.id})),{t:'tabs',id:'tb',src:{formId:'visit',titleF:'vd',bodyF:[],limit:5,fF:'vd',fV:'خوب'},tabs:[]}]}]);});
 await pg.waitForTimeout(400);
 const S=await pg.evaluate(()=>pgSnapPages(portalPages())),P=S.find(p=>p.id==='__pub').pub,J=JSON.stringify(S),keys=(f)=>[...new Set(P.recs[f].flatMap(r=>Object.keys(r.data)))].sort().join();
 console.log(keys('prod'),'|',keys('ord'),'|',keys('brand'),'|',keys('visit'),'|',keys('news'));
 ok(!/SECRET/.test(J),'no hidden value anywhere in the public data '+[...new Set(J.match(/SECRET_\w+/g)||[])]);ok(!/77700/.test(J)&&!/"u9"/.test(J),'cost price and registrar are not published');
 ok(keys('prod')==='br,cat,nm,ph,pr,szs,url','product: only card, filter, link and cart fields');ok(!P.files.some(x=>/doc/.test(x))&&P.files.length===3,'only images of the shown field are uploaded');
 ok(P.forms.prod.fields.every(x=>!['cost','sup','col','doc','sg'].includes(x.id)),'names of the other fields are not published either');
 ok(P.recs.ord.length===3&&keys('ord')==='amt,p,st','orders without customer and phone');ok(P.recs.visit.map(r=>r.id).join()==='v1','joined form: only records that appear in the report');
 ok(P.forms.buy.fields.length===2&&P.fill.includes('buy'),'fillable form keeps its full definition');ok(P.recs.news[0].data.n6&&!P.recs.news[1].data.n6,'plain list: first six filled fields of each record');
 // بازبینی مدیر
 await pg.evaluate(()=>{location.hash='#/portal';});await pg.waitForSelector('.pg-audit');await pg.click('.pg-audit');await pg.waitForSelector('.pg-aud');const au=await pg.evaluate(()=>[...document.querySelectorAll('.pg-aud')].map(x=>({t:x.querySelector('h3').textContent,on:(x.querySelector('.pg-aud-on')||{}).textContent||'',off:(x.querySelector('.pg-aud-off')||{}).textContent||''})));
 if(SHOT)await pg.screenshot({path:SHOT+'/audit.png'});{const p=au.find(x=>x.t==='کالا'),o=au.find(x=>x.t==='سفارش');ok(/نام کالا/.test(p.on)&&/بهای خرید/.test(p.off)&&/همراه/.test(o.off)&&!/همراه/.test(o.on),'admin sees what is and is not published');}
 // نمایش بازدیدکننده: پیش و پس یکسان
 const full=await pg.evaluate(S=>{const c=JSON.parse(JSON.stringify(S)),p=c.find(x=>x.id==='__pub').pub;Object.keys(p.forms).forEach(id=>{p.forms[id].fields=pgPubFields(getForm(id).fields);});
   Object.keys(p.recs).forEach(id=>{p.recs[id]=recordsOf(id).map(r=>({id:r.id,createdAt:r.createdAt,case:r.case,data:r.data}));});return c;},S);
 await pg.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());window.__k={f:Store.forms};Store.forms=[];Store.records={};['reports','cards','filters','portal'].forEach(k=>DB.set(k,[]));ORG_ID=null;dirRpc=async(fn)=>{if(fn==='fb_portal_get')return window.__S;return null;};});
 const view=async s=>{await pg.evaluate(s=>{window.__S=s;location.hash='#/login';},s);await pg.waitForTimeout(400);await pg.evaluate(()=>{location.hash='#/o1';});await pg.waitForSelector('.pg-pub .pg-recs .dcard');await pg.waitForTimeout(600);
   const t0=await pg.evaluate(()=>document.querySelector('.pg-pub').innerText);
   const flt=await pg.evaluate(()=>{const f=PUBX.filters.fl;return [['br','برند۱'],['br','SECRET'],['cat','ب']].map(([k,v])=>recordsOf('prod').filter(r=>fltMatch(f,{[k]:v},r)).map(r=>r.id).join());});
   const links=await pg.evaluate(()=>[...document.querySelectorAll('.pg-pub .dc-lnk a')].map(a=>a.textContent+a.href).join());return {t0,flt,links,cart:await pg.locator('.pg-pub .pg-cart-add').count()};};
 const a=await view(full),n=await view(S);if(SHOT)await pg.screenshot({path:SHOT+'/visitor.png',fullPage:true});
 if(a.t0!==n.t0)console.log('--- full\n'+a.t0+'\n--- min\n'+n.t0);
 ok(a.t0===n.t0&&/میز/.test(n.t0)&&/برند۱/.test(n.t0)&&/خوب/.test(n.t0),'visitor sees exactly the same page');ok(a.links===n.links&&/دیدن میز.*ex\.com/.test(n.links),'card links unchanged');ok(a.cart===n.cart&&n.cart===3,'cart buttons unchanged');
 ok(n.flt[0]===a.flt[0]&&n.flt[2]===a.flt[2]&&n.flt[0]==='p0,p2'&&n.flt[1]===''&&a.flt[1]!=='','filters work; hidden parts of a linked record can no longer be searched');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})();
