// ماتریس اتصال پایگاه‌داده‌ها: همهٔ روش‌های اتصال برنامه با یک سناریوی کامل (ساخت جدول‌ها، کاربر پیش‌فرض، جدول فرم، رکورد با متن فارسی و
// نویسه‌های خاص، به‌روزرسانی، افزودن/تغییر نام/تغییر نوع فیلد، حذف رکورد و فرم، صفحه‌بندی بیش از ۱۰۰۰ ردیف، گزارش حجم) آزموده می‌شوند.
//  • PostgreSQL واقعی (اگر postgres/psql روی دستگاه باشد): Neon (شبیه‌ساز پروتکل HTTP نئون روی PostgreSQL واقعی)، دروازهٔ Node واقعی، Worker واقعی
//  • SQLite واقعی (node:sqlite): Turso (شبیه‌ساز پروتکل /v2/pipeline)، دروازهٔ Node واقعی
//  • MySQL، SQL Server، Oracle (دروازه/ORDS/Worker-MySQL): سرور و درایورشان در این محیط نیست ⇒ «آزموده نشد»
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),{execSync,spawnSync}=require('child_process'),{chromium}=require('playwright');
process.removeAllListeners('warning');const {DatabaseSync}=require('node:sqlite');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..');
const {Psql}=require('../support/psql.cjs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'dbm-'));
// نگهبان SQL در حالت warn: هر دستور برنامه که در فهرست مجاز نباشد اینجا دیده می‌شود (فقط پرس‌وجوی خود آزمون از فهرست شاخص‌ها مجاز است)
const WARN=[],cw=console.warn;console.warn=(...a)=>/allow-list/.test(a[0])?WARN.push(String(a[0])):cw(...a);
// ---------- PostgreSQL محلی ----------
let PG=null,PG_WHY='';
function startPg(){
  let vs=[];try{vs=fs.readdirSync('/usr/lib/postgresql').map(Number).filter(n=>n>=16).sort((a,b)=>b-a);}catch{}
  const bin=vs.map(v=>`/usr/lib/postgresql/${v}/bin`).find(d=>fs.existsSync(d+'/postgres'));
  if(!bin||spawnSync('psql',['--version']).status!==0){PG_WHY='postgres/psql پیدا نشد';return null;}
  const v=Number((spawnSync('psql',['--version']).stdout+'').match(/(\d+)\./)[1]);if(v<16){PG_WHY='psql '+v;return null;} // \bind
  const dir=path.join(TMP,'pg'),port=21000+Math.floor(Math.random()*900),root=process.getuid&&process.getuid()===0;
  fs.mkdirSync(dir,{recursive:true});const as=c=>root?`su postgres -s /bin/sh -c ${JSON.stringify(c)}`:c;
  try{if(root){fs.chmodSync(TMP,0o755);execSync(`chown -R postgres ${dir}`);}
    execSync(as(`${bin}/initdb -D ${dir}/data -A trust -U postgres`),{stdio:'ignore'});
    execSync(as(`${bin}/pg_ctl -D ${dir}/data -o "-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off" -l ${dir}/log -w start`),{stdio:'ignore'});
  }catch(e){PG_WHY=e.message+' '+(()=>{try{return fs.readFileSync(dir+'/log','utf8').slice(-400);}catch{return '';}})();console.log('postgres start failed',PG_WHY);return null;}
  ['neon_t','gw_t','wk_t'].forEach(d=>execSync(`psql -h 127.0.0.1 -p ${port} -U postgres -c "CREATE DATABASE ${d}"`,{stdio:'ignore'}));
  return {port,stop:()=>{try{execSync(as(`${bin}/pg_ctl -D ${dir}/data -m immediate stop`),{stdio:'ignore'});}catch{}}};
}
// ---------- سرور برنامه و احراز هویت شبیه‌سازی‌شدهٔ Supabase (برای دروازه) ----------
const app=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
  if(u.pathname==='/auth/v1/user'){const t=(q.headers.authorization||'').split(' ')[1]||'';r.writeHead(t.startsWith('adm-')?200:401,{'content-type':'application/json'});return r.end(JSON.stringify({id:t,email:t+'@x',app_metadata:{fb_role:'admin'}}));}
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
// ---------- سناریو (درون صفحه، با توابع خود برنامه) ----------
async function scenario(desc){
  const R=[],ok=(c,m,x)=>R.push([!!c,m,x==null?'':String(x).slice(0,300)]);
  const step=async(m,f)=>{try{const v=await f();if(Array.isArray(v))ok(!!v[0],m,v[1]);else ok(v!==false,m,typeof v==='string'?v:'');}catch(e){ok(false,m,e.message);}};
  let d;try{d=dbDriver(desc);await dbq(d,'SELECT 1 AS x'+dualOf(d));ok(true,'اتصال');}catch(e){ok(false,'اتصال',e.message);return R;}
  const cnt=async c=>Number((await dbq(d,qs(d,'SELECT COUNT(*) AS n FROM {fb_items} WHERE {coll} = ? AND {deleted} = 0'),[c])).rows[0].n);
  const cols=async fid=>(await dbq(d,qs(d,'SELECT {field_id}, {col_name}, {col_type} FROM {fb_form_cols} WHERE {form_id} = ? ORDER BY {ord}'),[fid])).rows;
  const trow=async(fid,rid)=>(await dbq(d,`SELECT * FROM ${dq(d,dbTbl(fid))} WHERE ${dq(d,'rec_id')} = ?`,[rid])).rows[0];
  await step('ساخت جدول‌های اصلی (دو بار، بدون خطا)',async()=>{await dbInit(d);await dbInit(d);});
  await step('نقش‌ها و کاربر پیش‌فرض admin',async()=>{await orgDbSeedUsers(d);await orgDbSeedUsers(d);return await cnt('users')===1&&await cnt('roles')===3;});
  await step('بررسی گذرواژهٔ admin (مسیر ورود)',async()=>{const u=JSON.parse((await dbq(d,qs(d,"SELECT {data} FROM {fb_items} WHERE {coll} = 'users'"))).rows[0].data);return (await deriveHash('admin',u.salt,u.kdf))===u.hash;});
  const f={id:'fm1',title:'فرم آزمون',fields:[{id:'t',label:'نام',type:'text'},{id:'n',label:'مبلغ',type:'number'},{id:'dt',label:'تاریخ',type:'date'},{id:'c',label:'تأیید',type:'boolean'},{id:'s',label:'گزینه‌ها',type:'checkboxes',options:['الف','ب']}]};
  await step('فرم ← جدول فرم با ستون به نام فیلدها',async()=>{const w=await dbWriteItems(d,[{coll:'forms',id:f.id,data:f}]);if(w.length)throw new Error(w[0]);const c=await cols('fm1');return [c.length===5&&c[0].col_name==='نام',`${c.length} ستون: ${c.map(x=>x.col_name+':'+x.col_type).join('، ')}`];});
  const txt="سلام «دنیا» it's \"q\" \\ back\nخط دوم 🙂";
  const rec={id:'r1',createdAt:Date.now(),data:{t:txt,n:1234.5,dt:'2026-12-03',c:true,s:['الف','ب'],e:'a@b.c'}};
  await step('رکورد ← fb_items و جدول فرم',async()=>{const w=await dbWriteItems(d,[{coll:'records',id:'fm1/r1',data:{formId:'fm1',rec}}]);if(w.length)throw new Error(w[0]);
    const r=await trow('fm1','r1'),sv=r&&r['گزینه‌ها'],arr=typeof sv==='string'?JSON.parse(sv):sv;
    return [r&&r['نام']===txt&&Number(r['مبلغ'])===1234.5&&(r['تأیید']===true||Number(r['تأیید'])===1)&&JSON.stringify(arr)==='["الف","ب"]','سطر: '+JSON.stringify(r)];});
  await step('به‌روزرسانی همان رکورد (upsert)',async()=>{await dbWriteItems(d,[{coll:'records',id:'fm1/r1',data:{formId:'fm1',rec:{...rec,data:{...rec.data,n:99}}}}]);return Number((await trow('fm1','r1'))['مبلغ'])===99&&await cnt('records')===1;});
  await step('افزودن فیلد ← ستون تازه و پر شدن از رکوردهای قبلی',async()=>{f.fields.push({id:'e',label:'ایمیل',type:'text'});await dbWriteItems(d,[{coll:'forms',id:f.id,data:f}]);return (await trow('fm1','r1'))['ایمیل']==='a@b.c';});
  await step('تغییر برچسب ← تغییر نام ستون',async()=>{f.fields[0].label='نام کامل';await dbWriteItems(d,[{coll:'forms',id:f.id,data:f}]);const r=await trow('fm1','r1');return r['نام کامل']===txt&&!('نام' in r);});
  await step('تغییر نوع فیلد ← ستون تازه، ستون قدیمی نگه داشته می‌شود',async()=>{f.fields[1].type='text';await dbWriteItems(d,[{coll:'forms',id:f.id,data:f}]);const r=await trow('fm1','r1'),k=Object.keys(r);return String(r['مبلغ'])==='99'&&k.some(x=>/_old_/.test(x));});
  await step('خواندن دوباره (رفت‌وبرگشت JSON و متن فارسی/ویژه)',async()=>{const all=await dbReadAll(d,'');const x=all.find(r=>r.coll==='records'&&r.id==='fm1/r1');return x&&x.data.rec.data.t===txt&&JSON.stringify(x.data.rec.data.s)==='["الف","ب"]';});
  await step('حذف رکورد ← حذف سطر جدول فرم',async()=>{await dbWriteItems(d,[{coll:'records',id:'fm1/r1',deleted:true}]);return !(await trow('fm1','r1'))&&await cnt('records')===0;});
  // 1.110.0: نوع دلخواه ستون، کلید مرکب، یکتا و شاخص
  const ixs=async()=>(await dbq(d,qs(d,"SELECT {field_id}, {col_name}, {label} FROM {fb_form_cols} WHERE {form_id} = ? ORDER BY {field_id}"),['@ix/fm2'])).rows;
  const real=async()=>(await dbq(d,d.dialect==='pg'?"SELECT indexname AS n FROM pg_indexes WHERE tablename = 'frm_fm2' AND indexname LIKE 'ix%'":"SELECT name AS n FROM sqlite_master WHERE type = 'index' AND tbl_name = 'frm_fm2' AND name LIKE 'ix%'")).rows.map(x=>x.n).sort();
  const g={id:'fm2',title:'نوع‌ها',fields:[{id:'k1',label:'کد',type:'text',key:true,dbt:{t:'str',n:5}},{id:'k2',label:'سال',type:'number',key:true,dbt:{t:'int'}},{id:'u',label:'ایمیل',type:'email',uniq:true},{id:'i',label:'مبلغ',type:'money',idx:true,dbt:{t:'dec',n:10,s:2}},
    {id:'j',label:'تاریخ',type:'jdate',dbt:{t:'date'}},{id:'j2',label:'زمان',type:'date',dbt:{t:'dt'}},{id:'h',label:'ساعت',type:'time',dbt:{t:'time'}},{id:'b',label:'فعال',type:'boolean',dbt:{t:'int'}},{id:'n',label:'شماره',type:'text',dbt:{t:'big'}},{id:'e',label:'نسبت',type:'number',dbt:{t:'float'}}]};
  const D8=v=>v instanceof Date?v.toISOString().slice(0,10):String(v).slice(0,10);
  await step('نوع دلخواه ستون: مقدارها با نوع درست ذخیره می‌شوند',async()=>{const w=await dbWriteItems(d,[{coll:'forms',id:'fm2',data:g},{coll:'records',id:'fm2/a',data:{formId:'fm2',rec:{id:'a',createdAt:Date.now(),data:{k1:'ABCDEFGH',k2:1403.4,u:'a@b.c',i:1234.567,j:'1403-01-01',j2:'2026-12-03',h:'14:30',b:true,n:'۱۲۳۴۵۶۷۸۹۰۱',e:0.25}}}}]);if(w.length)throw new Error(w.join(' | '));
    const r=await trow('fm2','a');return [r['کد']==='ABCDE'&&Number(r['سال'])===1403&&Number(r['مبلغ'])===1234.57&&D8(r['تاریخ'])==='2024-03-20'&&/2026-12-03/.test(String(r['زمان'] instanceof Date?r['زمان'].toISOString():r['زمان']))&&/^14:30/.test(r['ساعت'])&&Number(r['فعال'])===1&&Number(r['شماره'])===12345678901&&Number(r['نسبت'])===0.25,JSON.stringify(r)];});
  await step('مقدار ناسازگار با نوع ⇒ خالی، سطر از دست نمی‌رود',async()=>{const w=await dbWriteItems(d,[{coll:'records',id:'fm2/b',data:{formId:'fm2',rec:{id:'b',createdAt:Date.now(),data:{k1:'x',k2:9e12,i:1e12,j:'1403-13-40',h:'99:99',n:'abc'}}}}]);if(w.length)throw new Error(w[0]);const r=await trow('fm2','b');return r&&['سال','مبلغ','تاریخ','ساعت','شماره'].every(k=>r[k]==null);});
  await step('شاخص‌ها: کلید مرکب + یکتا + شاخص، واقعاً در پایگاه',async()=>{const x=await ixs(),q=await real();return [x.map(y=>y.field_id).join()==='@key,i,u'&&x[0].label==='k1:'+dbColOf(d,g.fields[0])+'+k2:'+dbColOf(d,g.fields[1])&&JSON.stringify(q)===JSON.stringify(x.map(y=>y.col_name).sort()),JSON.stringify(x)+' / '+q];});
  await step('ذخیرهٔ دوباره شاخص تازه نمی‌سازد؛ برداشتن شاخص آن را حذف می‌کند',async()=>{const q0=await real();await dbWriteItems(d,[{coll:'forms',id:'fm2',data:g}]);const q1=await real();delete g.fields[3].idx;await dbWriteItems(d,[{coll:'forms',id:'fm2',data:g}]);const q2=await real();return [String(q0)===String(q1)&&q2.length===2,q0+' → '+q2];});
  await step('دو بار تغییر نوع ستون: پشتیبان‌ها هم‌نام نمی‌شوند و شاخص با ستون تازه بازساخته می‌شود',async()=>{g.fields[2].label='نشانی الکترونیکی بسیار بلند برای آزمون نام ستون';for(const t of [{t:'str',n:80},{t:'str',n:90}]){g.fields[2].dbt=t;const w=await dbWriteItems(d,[{coll:'forms',id:'fm2',data:g}]);if(w.length)throw new Error(w[0]);}
    const c=(await cols('fm2')).find(x=>x.field_id==='u'),r=await trow('fm2','a'),x=(await ixs()).find(y=>y.field_id==='u');return [r[c.col_name]==='a@b.c'&&/90/.test(c.col_type)&&/90/.test(x.label)&&(await real()).length===2,c.col_type];});
  await step('حذف فرم ← ردیف شاخص‌ها هم پاک می‌شود',async()=>{await dbWriteItems(d,[{coll:'forms',id:'fm2',deleted:true}]);return (await ixs()).length===0;});
  await step('صفحه‌بندی (۱۰۵۰ ردیف)',async()=>{const it=[];for(let i=0;i<1050;i++)it.push({coll:'zz',id:'z'+i,data:{i}});await dbWriteItems(d,it);const all=await dbReadAll(d,'');return all.filter(r=>r.coll==='zz').length===1050;});
  await step('گزارش پایگاه (جدول‌ها، کاربران، حجم)',async()=>{const s=await dbStats(d);return [s.tables>=3&&s.users===1&&s.size>0,`جدول‌ها ${s.tables}، کاربران ${s.users}، فرم‌ها ${s.forms}، حجم ${s.size} بایت، باقی‌مانده ${s.free==null?'نامعلوم':s.free}`];});
  await step('حذف فرم ← حذف جدول فرم',async()=>{await dbWriteItems(d,[{coll:'forms',id:'fm1',deleted:true}]);try{await dbq(d,`SELECT * FROM ${dq(d,dbTbl('fm1'))}`);return false;}catch{return (await cols('fm1')).length===0;}});
  return R;
}
(async()=>{
  PG=startPg();
  const appPort=await listen(app),base=`http://127.0.0.1:${appPort}`;
  // دروازهٔ واقعی (کپی موقت با ماژول آزمایشی pg)
  const gwDir=path.join(TMP,'gateway');fs.cpSync(path.join(SRC,'gateway'),gwDir,{recursive:true});fs.cpSync(path.join(__dirname,'../support/fake_modules'),path.join(gwDir,'node_modules'),{recursive:true});
  fs.cpSync(path.join(__dirname,'../support/psql.cjs'),path.join(gwDir,'psql.cjs'));
  fs.rmSync(path.join(gwDir,'node_modules/mysql2'),{recursive:true,force:true}); // دروازه: فقط pg (آزمایشی)؛ mysql2/mssql/oracledb نصب نیست
  const {createGateway}=await import(path.join(gwDir,'server.mjs'));
  const gw=createGateway({GATEWAY_SECRET:'s3cret',SUPABASE_URL:base,SUPABASE_ANON_KEY:'k',ALLOW_SQLITE:'1',GATEWAY_SQL:'warn',DATA_DIR:path.join(TMP,'gwdata')});const gwPort=await listen(gw),gwUrl=`http://127.0.0.1:${gwPort}`;
  const reg=async(who,type,conn)=>{const r=await fetch(gwUrl+'/register',{method:'POST',headers:{authorization:'Bearer adm-'+who,'content-type':'application/json'},body:JSON.stringify({type,conn})});const j=await r.json();if(!r.ok)throw new Error(j.error);return {k:'gateway',url:gwUrl,instance:j.instance,key:j.key,type};};
  // Worker واقعی (worker-sql/worker.js با ماژول آزمایشی pg)
  const wkDir=path.join(TMP,'worker');fs.mkdirSync(wkDir);fs.cpSync(path.join(SRC,'worker-sql/worker.js'),path.join(wkDir,'worker.mjs'));fs.cpSync(path.join(__dirname,'../support/fake_modules'),path.join(wkDir,'node_modules'),{recursive:true});fs.cpSync(path.join(gwDir,'psql.cjs'),path.join(wkDir,'psql.cjs'));
  const worker=(await import(path.join(wkDir,'worker.mjs'))).default;
  const wkSrv=http.createServer(async(q,r)=>{const ch=[];for await(const c of q)ch.push(c);const res=await worker.fetch(new Request('http://w'+q.url,{method:q.method,headers:q.headers,body:q.method==='POST'?Buffer.concat(ch):undefined}),
    {TOKEN:'wt',DB_TYPE:'pg',SQL_GUARD:'warn',HYPERDRIVE:{connectionString:`postgres://postgres@127.0.0.1:${PG?PG.port:1}/wk_t`}});r.writeHead(res.status,Object.fromEntries(res.headers));r.end(Buffer.from(await res.arrayBuffer()));});
  const wkUrl=`http://127.0.0.1:${await listen(wkSrv)}/`;
  // شبیه‌ساز HTTP نئون روی PostgreSQL واقعی
  const neonPg=PG?new Psql({port:PG.port,database:'neon_t'}):null,seenNeon=[];
  const neonRoute=async rt=>{const q=rt.request(),h=q.headers();seenNeon.push({ct:h['content-type']||'',cs:h['neon-connection-string']||''});const b=q.postDataJSON();
    try{const r=await neonPg.query(b.query,b.params||[]);await rt.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({command:'',rowCount:r.rowCount,rows:r.rows,fields:[]})});}
    catch(e){await rt.fulfill({status:400,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({message:e.message,code:e.code})});}};
  // شبیه‌ساز Turso روی SQLite واقعی
  const TS=new DatabaseSync(':memory:');
  const tursoRoute=async rt=>{const b=rt.request().postDataJSON(),results=[];
    for(const rq of b.requests){if(rq.type!=='execute'){results.push({type:'ok',response:{type:'close'}});continue;}
      const args=(rq.stmt.args||[]).map(a=>a.type==='null'?null:a.type==='integer'?Number(a.value):a.type==='float'?Number(a.value):a.value);
      try{const st=TS.prepare(rq.stmt.sql);let rows=[],cols=[],ch=0;
        if(/^\s*(select|with|pragma)/i.test(rq.stmt.sql)){cols=st.columns().map(c=>c.name);rows=st.all(...args).map(o=>cols.map(c=>o[c]==null?{type:'null'}:typeof o[c]==='number'?(Number.isInteger(o[c])?{type:'integer',value:String(o[c])}:{type:'float',value:o[c]}):typeof o[c]==='bigint'?{type:'integer',value:String(o[c])}:{type:'text',value:String(o[c])}));}
        else ch=Number(st.run(...args).changes||0);
        results.push({type:'ok',response:{type:'execute',result:{cols:cols.map(name=>({name})),rows,affected_row_count:ch}}});}
      catch(e){results.push({type:'error',error:{message:String(e.message)}});}}
    await rt.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({results})});};
  const b=await chromium.launch(),pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.route(/api\.[^/]*neon\.tech\/sql/,neonRoute);await pg.route(/turso\.io/,tursoRoute);
  await pg.goto(base+'/');await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
  const T=[
    ['PostgreSQL — مستقیم (Neon)',PG&&{k:'neon',conn:'postgresql://u:p@ep-test-123-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'},'PostgreSQL '+(PG?'محلی واقعی':'')+' پشت شبیه‌ساز پروتکل HTTP نئون'],
    ['SQLite — مستقیم (Turso)',{k:'turso',conn:'libsql://acme-x.turso.io?authToken=T'},'SQLite واقعی (node:sqlite) پشت شبیه‌ساز پروتکل Turso'],
    ['PostgreSQL — دروازهٔ Node',PG&&(async()=>reg('pg','postgres',`postgres://postgres:x@127.0.0.1:${PG.port}/gw_t`)),'دروازهٔ واقعی + PostgreSQL واقعی'],
    ['SQLite — دروازهٔ Node',async()=>reg('sl','sqlite','sqlite:///t.db'),'دروازهٔ واقعی + SQLite واقعی'],
    ['PostgreSQL — Cloudflare Worker',PG&&{k:'httpsql',url:wkUrl,token:'wt',type:'pg'},'کد واقعی worker.js (بیرون از Cloudflare) + PostgreSQL واقعی'],
  ];
  const report=[];
  for(const [name,mk,how] of T){
    if(!mk){console.log('SKIP',name,'— PostgreSQL ≥ ۱۶ روی این دستگاه نیست');if(process.env.DBM_REQUIRE_PG)ok(false,name+': PostgreSQL محلی راه نیفتاد '+(PG_WHY||''));report.push({name,how,skip:'PostgreSQL محلی نیست'});continue;}
    let desc;try{desc=typeof mk==='function'?await mk():mk;}catch(e){ok(false,`${name}: ثبت در دروازه — ${e.message}`);report.push({name,how,res:[[false,'ثبت',e.message]]});continue;}
    const R=await pg.evaluate(async([src,desc])=>{const f=eval('('+src+')');return f(desc);},[scenario.toString(),desc]);
    R.forEach(([c,m,x])=>{ok(c,`${name}: ${m}${x?' — '+x.replace(/\n/g,' '):''}`);});report.push({name,how,res:R});
  }
  // دروازه بدون درایور: پیام روشن
  for(const [t,conn] of [['mysql','mysql://u:p@db.example.com:3306/x'],['mssql','mssql://u:p@db.example.com:1433/x'],['oracle','oracle://u:p@db.example.com:1521/XE']]){
    const r=await fetch(gwUrl+'/test',{method:'POST',headers:{authorization:'Bearer adm-z','content-type':'application/json'},body:JSON.stringify({type:t,conn})}),j=await r.json();
    ok(r.status===400&&/درایور|نصب نیست|برقرار نشد/.test(j.error),`دروازه ${t} بدون درایور ← پیام روشن: ${j.error}`);report.push({name:'دروازه — '+t,how:'درایور و سرور در این محیط نیست',skip:j.error});
  }
  if(PG)ok(seenNeon.length>0&&seenNeon.every(x=>!/json/i.test(x.ct)&&/^postgresql:/.test(x.cs)),'Neon: بدون Content-Type و با Neon-Connection-String');
  if(process.env.DBM_REPORT)fs.writeFileSync(process.env.DBM_REPORT,JSON.stringify(report,null,1));
  {const bad=WARN.filter(x=>!/pg_indexes|sqlite_master WHERE type = 'index'/.test(x));ok(WARN.length>0&&!bad.length,'نگهبان SQL: همهٔ دستورهای برنامه در فهرست مجاز است '+[...new Set(bad)].slice(0,5).join(' | '));}
  ok(!errs.length,'no page errors '+errs.join(' | '));
  await b.close();app.close();gw.close();await gw.closeAll();wkSrv.close();neonPg&&neonPg.end();PG&&PG.stop();
  process.exit(process.exitCode||0);
})().catch(e=>{console.error(e);PG&&PG.stop();process.exit(1);});
