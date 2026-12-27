// پایگاه اصلی روی دروازه (1.96.0): دروازه با MAIN_DB_URL جای Supabase را روی PostgreSQL واقعی می‌گیرد — همهٔ SQLهای supabase/ روی آن اجرا
// می‌شوند و برنامه با همان نشانی‌ها (/auth/v1، /rest/v1، /storage/v1، /functions/v1) کار می‌کند: ورود و تازه‌سازی توکن، RLS و GRANTها،
// rpc با آرایه/پیش‌فرض/جدول، فیلترهای PostgREST، upsert، فایل‌ها، وب‌هوک و در پایان همگام‌سازی واقعی برنامه در مرورگر.
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),{execSync,spawnSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SRC=path.resolve(__dirname,'../..');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'gwmain-'));
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';
  fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
let PG_WHY='';
function startPg(){
  let vs=[];try{vs=fs.readdirSync('/usr/lib/postgresql').map(Number).filter(n=>n>=13).sort((a,b)=>b-a);}catch{}
  const bin=vs.map(v=>`/usr/lib/postgresql/${v}/bin`).find(d=>fs.existsSync(d+'/postgres'));
  if(!bin||spawnSync('psql',['--version']).status!==0){PG_WHY='postgres/psql پیدا نشد';return null;}
  const dir=path.join(TMP,'pg'),port=22000+Math.floor(Math.random()*900),root=process.getuid&&process.getuid()===0;
  fs.mkdirSync(dir,{recursive:true});const as=c=>root?`su postgres -s /bin/sh -c ${JSON.stringify(c)}`:c;
  try{if(root){fs.chmodSync(TMP,0o755);execSync(`chown -R postgres ${dir}`);}
    execSync(as(`${bin}/initdb -D ${dir}/data -A trust -U postgres`),{stdio:'ignore'});
    execSync(as(`${bin}/pg_ctl -D ${dir}/data -o "-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off" -l ${dir}/log -w start`),{stdio:'ignore'});
    execSync(`psql -h 127.0.0.1 -p ${port} -U postgres -c "CREATE DATABASE main_t"`,{stdio:'ignore'});
  }catch(e){PG_WHY=e.message;return null;}
  return {port,stop:()=>{try{execSync(as(`${bin}/pg_ctl -D ${dir}/data -m immediate stop`),{stdio:'ignore'});}catch{}}};
}
function pgModDir(){ // درایور واقعی pg (tests/package.json)؛ مسیر node_modules که pg در آن است
  for(const base of [path.join(__dirname,'..'),...String(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean)]){
    try{const p=require.resolve('pg/package.json',{paths:[base]});return path.dirname(path.dirname(p));}catch{}}
  return null;
}
(async()=>{
  const PG=startPg(),mods=pgModDir();
  if(!PG||!mods){console.log('SKIP پایگاه اصلی دروازه —',PG?'درایور pg نصب نیست':PG_WHY);if(process.env.DBM_REQUIRE_PG)ok(false,'PostgreSQL و درایور pg برای آزمون پایگاه اصلی لازم است: '+(PG?'npm i pg':PG_WHY));else console.log('PASS (رد شد: محیط بدون PostgreSQL)');PG&&PG.stop();process.exit();}
  const gwDir=path.join(TMP,'gateway');fs.cpSync(path.join(SRC,'gateway'),gwDir,{recursive:true});fs.symlinkSync(mods,path.join(gwDir,'node_modules'),'dir');
  const {createGateway}=await import(path.join(gwDir,'server.mjs'));const {parseQuery,mainKeys}=await import(path.join(gwDir,'main.mjs'));
  const DBURL=`postgres://postgres@127.0.0.1:${PG.port}/main_t`;
  const gw=createGateway({GATEWAY_SECRET:'top-secret',MAIN_DB_URL:DBURL,MAIN_INIT:'1',SQL_DIR:path.join(SRC,'supabase'),ALLOW_SQLITE:'1',DATA_DIR:path.join(TMP,'gwdata')});
  const M=await gw.main;ok(!!M,'دروازه با MAIN_DB_URL راه افتاد و همهٔ SQLهای supabase/ روی PostgreSQL ساده اجرا شد');if(!M){PG.stop();return;}
  const GW=`http://127.0.0.1:${await listen(gw)}`,ANON=mainKeys({GATEWAY_SECRET:'top-secret'}).anon;
  const q=(sql,p)=>M.pool.query(sql,p);
  // ---- تجزیهٔ پرس‌وجوی PostgREST ----
  {const r=parseQuery(new URLSearchParams('select=coll,id&coll=eq.forms&id=in.(a,"b,c")&deleted=is.false&updated_at=gte.2020-01-01&order=updated_at.asc,id.desc&limit=10&offset=5&on_conflict=x'));
   ok(r.sel==='_t."coll", _t."id"'&&/_t\."coll" = \$1/.test(r.where)&&/= ANY\(\$2\)/.test(r.where)&&JSON.stringify(r.params[1])==='["a","b,c"]'&&/IS FALSE/.test(r.where)&&/>= \$3/.test(r.where)&&r.order===' ORDER BY _t."updated_at" ASC, _t."id" DESC'&&r.page===' LIMIT 10 OFFSET 5','تجزیهٔ پرس‌وجوی PostgREST: select، eq، in با نقل‌قول، is، gte، order چندتایی، limit/offset');
   let e='';try{parseQuery(new URLSearchParams('a;drop=eq.1'));}catch(x){e=x.message;}ok(/نامعتبر/.test(e),'نام ستون ناامن رد می‌شود (تزریق SQL ممکن نیست)');}
  const H=(t,x={})=>({apikey:ANON,'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{}),...x});
  const J=async(m,u,b,h)=>{const r=await fetch(GW+u,{method:m,headers:h,body:b==null?undefined:(typeof b==='string'||Buffer.isBuffer(b)?b:JSON.stringify(b))});const t=await r.text();let j=null;try{j=t?JSON.parse(t):null;}catch{j=t;}return {s:r.status,j};};
  // ---- /health و کلید ----
  const hh=await (await fetch(GW+'/health')).json();ok(hh.main&&hh.main.ok&&hh.main.anon===ANON,'/health حالت پایگاه اصلی و کلید عمومی (publishable) را برای پرکردن خودکار در برنامه می‌دهد');
  ok((await J('POST','/rest/v1/rpc/fb_portal_get',{o:'x'},{'content-type':'application/json'})).s===401,'بدون apikey ⇒ 401 (مانند Supabase)');
  // ---- کاربران و ورود ----
  await M.setUser('Boss@Example.ir','boss-pass1',{sup:true,admin:true});await M.setUser('user@example.ir','user-pass1');
  const bad=await J('POST','/auth/v1/token?grant_type=password',{email:'boss@example.ir',password:'nope'},H());
  ok(bad.s===400&&bad.j.error==='invalid_grant'&&bad.j.error_description,'رمز نادرست ⇒ 400 invalid_grant با error_description (پیام ورود برنامه)');
  const lg=await J('POST','/auth/v1/token?grant_type=password',{email:'boss@example.ir',password:'boss-pass1'},H());
  ok(lg.s===200&&lg.j.access_token&&lg.j.refresh_token&&lg.j.expires_in===3600&&lg.j.user.app_metadata.fb_super===true,'ورود با ایمیل (بی‌حساسیت به بزرگی حروف) و رمز ⇒ access/refresh token و app_metadata');
  const T=lg.j.access_token;
  const me=await J('GET','/auth/v1/user',null,H(T));ok(me.s===200&&me.j.email==='boss@example.ir','/auth/v1/user مشخصات نشست را می‌دهد');
  const rf=await J('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:lg.j.refresh_token},H());const rf2=await J('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:lg.j.refresh_token},H());
  ok(rf.s===200&&rf.j.access_token&&rf.j.refresh_token!==lg.j.refresh_token&&rf2.s===400,'تازه‌سازی توکن چرخشی است؛ توکن تازه‌سازی مصرف‌شده دوباره پذیرفته نمی‌شود');
  const ul=await J('POST','/auth/v1/token?grant_type=password',{email:'user@example.ir',password:'user-pass1'},H()),UT=ul.j.access_token;
  const pw=await J('PUT','/auth/v1/user',{password:'user-pass2'},H(UT));const pw2=await J('POST','/auth/v1/token?grant_type=password',{email:'user@example.ir',password:'user-pass2'},H());
  ok(pw.s===200&&pw2.s===200,'تغییر رمز از صفحهٔ نمایه (PUT /auth/v1/user) و ورود با رمز تازه');
  const forged=T.split('.').slice(0,2).join('.')+'.AAAA';ok((await J('GET','/auth/v1/user',null,H(forged))).s===401,'JWT با امضای جعلی ⇒ 401');
  ok((await J('POST','/auth/v1/signup',{email:'n@x.ir',password:'123456'},H())).s===403,'ثبت‌نام آزاد به‌طور پیش‌فرض بسته است (MAIN_SIGNUP)');
  // ---- جدول‌ها (fb_items با RLS همان security.sql) ----
  const up=await J('POST','/rest/v1/fb_items?on_conflict=coll,id',[{coll:'forms',id:'f1',data:{title:'فرم ۱',sys:'s1'},deleted:false},{coll:'forms',id:'f2',data:{title:'فرم ۲'},deleted:false}],H(T,{prefer:'resolution=merge-duplicates,return=minimal'}));
  const up2=await J('POST','/rest/v1/fb_items?on_conflict=coll,id',[{coll:'forms',id:'f1',data:{title:'فرم یک',sys:'s1'},deleted:false}],H(T,{prefer:'resolution=merge-duplicates,return=representation'}));
  ok(up.s===201&&up.j===null&&up2.s===201&&up2.j[0].data.title==='فرم یک'&&up2.j[0].sys==='s1','upsert (merge-duplicates) درج و به‌روزرسانی می‌کند؛ تریگرها (sys، updated_at) اجرا می‌شوند');
  const g=await J('GET','/rest/v1/fb_items?select=coll,id,data,deleted&coll=eq.forms&id=in.(%22f1%22,%22f2%22)&order=id.desc&limit=1&offset=0',null,H(T));
  ok(g.s===200&&g.j.length===1&&g.j[0].id==='f2'&&Object.keys(g.j[0]).join()==='coll,id,data,deleted','GET با select، eq، in، order، limit همان شکل پاسخ PostgREST');
  const since=await J('GET','/rest/v1/fb_items?select=coll,id,updated_at&updated_at=gte.1970-01-01T00:00:00Z&order=updated_at.asc,coll.asc,id.asc&limit=1000&offset=0',null,H(T));
  ok(since.s===200&&since.j.length===2&&/T/.test(since.j[0].updated_at),'دریافت تغییرات از یک زمان (همان پرس‌وجوی همگام‌سازی برنامه)');
  const an=await J('GET','/rest/v1/fb_items?select=id',null,H());ok(an.s===200&&Array.isArray(an.j)&&an.j.length===0,'ناشناس (anon) به‌دلیل RLS هیچ ردیفی نمی‌بیند');
  const anw=await J('POST','/rest/v1/fb_items',[{coll:'forms',id:'x',data:{}}],H());ok(anw.s===401&&anw.j.code==='42501','نوشتن ناشناس ⇒ 401 با کد 42501 (RLS)');
  const pa=await J('PATCH','/rest/v1/fb_items?coll=eq.forms&id=eq.f2',{deleted:true},H(T,{prefer:'return=representation'}));
  ok(pa.s===200&&pa.j.length===1&&pa.j[0].deleted===true,'PATCH با فیلتر و return=representation');
  const de=await J('DELETE','/rest/v1/fb_items?coll=eq.forms&id=eq.f2',null,H(T));const cnt=(await q("select count(*)::int n from public.fb_items where coll='forms'")).rows[0].n;
  ok(de.s===204&&cnt===1,'DELETE با فیلتر');
  ok((await J('GET','/rest/v1/nope_table',null,H(T))).s===404,'جدول ناموجود ⇒ 404');
  // ---- rpc ----
  await q(`create or replace function public.t_arr(ids text[], n int default 2) returns jsonb language sql as $$ select jsonb_build_object('n', n, 'len', coalesce(array_length(ids,1),0), 'first', ids[1]) $$;
    create or replace function public.t_tab(k int) returns table(a int, b text) language sql as $$ select g, 'v'||g from generate_series(1,k) g $$;
    create or replace function public.t_set(k int) returns setof text language sql as $$ select 'x'||g from generate_series(1,k) g $$;
    create or replace function public.t_scalar(s text) returns text language sql as $$ select upper(s) $$;
    create or replace function public.t_void() returns void language sql as $$ select 1 $$;
    create or replace function public.t_me() returns text language sql stable as $$ select coalesce(auth.uid()::text,'-')||'|'||coalesce(auth.email(),'-')||'|'||current_user $$;
    create or replace function public.t_priv() returns int language sql as $$ select 1 $$; revoke all on function public.t_priv() from public, anon, authenticated;`);
  const r1=await J('POST','/rest/v1/rpc/t_arr',{ids:['a','b','c']},H());const r2=await J('POST','/rest/v1/rpc/t_arr',{ids:[],n:5},H());
  ok(r1.s===200&&r1.j.n===2&&r1.j.len===3&&r1.j.first==='a'&&r2.j.n===5&&r2.j.len===0,'rpc: آرگومان آرایه (پر/خالی) و آرگومان پیش‌فرض');
  const r3=await J('POST','/rest/v1/rpc/t_tab',{k:2},H()),r4=await J('POST','/rest/v1/rpc/t_set',{k:3},H()),r5=await J('POST','/rest/v1/rpc/t_scalar',{s:'ab'},H()),r6=await J('POST','/rest/v1/rpc/t_void',{},H());
  ok(JSON.stringify(r3.j)==='[{"a":1,"b":"v1"},{"a":2,"b":"v2"}]'&&JSON.stringify(r4.j)==='["x1","x2","x3"]'&&r5.j==='AB'&&r6.s===200&&r6.j===null,'rpc: returns table ⇒ آرایهٔ شیء، setof ⇒ آرایه، مقدار ساده ⇒ JSON، void ⇒ null');
  const meA=await J('POST','/rest/v1/rpc/t_me',{},H()),meU=await J('POST','/rest/v1/rpc/t_me',{},H(T));
  ok(meA.j==='-|-|anon'&&meU.j===lg.j.user.id+'|boss@example.ir|authenticated','نقش و ادعاهای JWT در پایگاه: auth.uid()، auth.email() و current_user (anon / authenticated)');
  const pr=await J('POST','/rest/v1/rpc/t_priv',{},H());ok(pr.s===401&&pr.j.code==='42501','تابع بدون GRANT برای anon ⇒ 401 (revoke در SQLها مانند Supabase اثر دارد)');
  const nf=await J('POST','/rest/v1/rpc/no_such_fn',{a:1},H());ok(nf.s===404&&nf.j.code==='PGRST202','تابع ناموجود یا آرگومان ناشناخته ⇒ 404 PGRST202');
  // ---- دفتر سازمان‌ها و پورتال (SQLهای واقعی برنامه) ----
  const ou=await J('POST','/rest/v1/rpc/fb_org_upsert',{o:'acme',nm:'شرکت آزمون'},H(T));
  ok(ou.s===200&&(await q("select name from public.fb_orgs where id='acme'")).rows[0].name==='شرکت آزمون','مدیر کل (fb_super در app_metadata) سازمان می‌سازد: fb_org_upsert');
  const ouU=await J('POST','/rest/v1/rpc/fb_org_upsert',{o:'acme2',nm:'x'},H(pw2.j.access_token));ok(ouU.s>=400&&/super/.test(ouU.j.message),'کاربر عادی نمی‌تواند سازمان بسازد (not super admin)');
  await q(`update public.fb_orgs set portal='[{"id":"p1","blocks":[{"t":"form","formId":"F9"}]}]'::jsonb where id='acme'`);
  const ps=await J('POST','/rest/v1/rpc/fb_portal_submit',{o:'acme',f:'F9',data:{name:'علی'}},H()),ps2=await J('POST','/rest/v1/rpc/fb_portal_submit',{o:'acme',f:'ZZ',data:{}},H());
  const inbox=(await q("select form_id, data->>'name' n from public.fb_portal_inbox where org_id='acme'")).rows;
  ok(ps.s===200&&ps.j.ok===true&&inbox.length===1&&inbox[0].n==='علی'&&ps2.s===400&&/پورتال/.test(ps2.j.message),'پورتال عمومی: ثبت پاسخ فرم با anon در صندوق؛ فرم خارج از پورتال ⇒ 400 با پیام فارسی (P0001)');
  const pf=await J('POST','/rest/v1/rpc/fb_portal_file_get',{o:'acme',fid:'nope'},H());ok(pf.s===200&&pf.j===null,'تصویر ناموجود پورتال ⇒ null');
  // ---- فایل‌ها (storage.objects + سیاست‌های files.sql/org_items.sql) ----
  const bytes=Buffer.from([0,1,2,250,251,252,10,13]);
  const fu=await J('POST','/storage/v1/object/fb-files/'+encodeURIComponent('rec/1 a.bin'),bytes,H(T,{'content-type':'application/x-test','x-upsert':'true'}));
  const fu2=await J('POST','/storage/v1/object/fb-files/'+encodeURIComponent('rec/1 a.bin'),bytes,H(T,{'content-type':'application/x-test'}));
  ok(fu.s===200&&fu.j.Key==='fb-files/rec/1 a.bin'&&fu2.s===409,'بارگذاری فایل (x-upsert) و تکرار بدون upsert ⇒ 409');
  const dl=await fetch(GW+'/storage/v1/object/authenticated/fb-files/'+encodeURIComponent('rec/1 a.bin'),{headers:H(T)});const dlb=Buffer.from(await dl.arrayBuffer());
  ok(dl.status===200&&dl.headers.get('content-type')==='application/x-test'&&dlb.equals(bytes),'دریافت فایل: بایت‌ها و نوع محتوا بی‌تغییر');
  ok((await fetch(GW+'/storage/v1/object/authenticated/fb-files/'+encodeURIComponent('rec/1 a.bin'),{headers:H()})).status===404,'ناشناس فایل خصوصی را نمی‌بیند (RLS)');
  const fd=await J('DELETE','/storage/v1/object/fb-files',{prefixes:['rec/1 a.bin','nope']},H(T));
  ok(fd.s===200&&fd.j.length===1&&(await fetch(GW+'/storage/v1/object/authenticated/fb-files/'+encodeURIComponent('rec/1 a.bin'),{headers:H(T)})).status===404,'حذف گروهی فایل‌ها با prefixes (پاک‌سازی سطل بازیافت)');
  // ---- تابع‌های لبه ----
  ok((await J('GET','/functions/v1/fb-hook?k=bad&name=x',null,{})).s===400,'fb-hook بدون کلید معتبر ⇒ 400');
  const hk=await J('POST','/functions/v1/fb-hook?k='+'a'.repeat(64)+'&signal=s1',{x:1},{'content-type':'application/json'});ok(hk.s===404||hk.s===400,'fb-hook با کلید ناشناخته ⇒ خطای fb_hook_push (بدون apikey، مانند Supabase)');
  ok((await J('POST','/functions/v1/fb-conn',{url:'https://127.0.0.1/x'},{'content-type':'application/json'})).s===403&&(await J('POST','/functions/v1/fb-conn',{url:'http://example.com'},{'content-type':'application/json'})).s===400,'fb-conn: میزبان خصوصی ⇒ 403، فقط https');
  ok((await J('GET','/functions/v1/bale-relay/nope',null,{})).s===400,'bale-relay مسیر نامعتبر را رد می‌کند');
  // ---- دروازهٔ SQL سازمان‌ها با نشست همین پایگاه اصلی ----
  const t1=await J('POST','/test',{type:'sqlite',conn:'a.db'},{authorization:'Bearer '+T,'content-type':'application/json'}),t2=await J('POST','/test',{type:'sqlite',conn:'a.db'},{authorization:'Bearer '+pw2.j.access_token,'content-type':'application/json'});
  ok(t1.s===200&&t2.s===403,'ثبت پایگاه سازمان در دروازه با نشست پایگاه اصلی: مدیر مجاز، کاربر عادی 403');

  // ---- برنامه در مرورگر با همین پایگاه اصلی ----
  const base=`http://127.0.0.1:${await listen(app)}`;const b=await chromium.launch();const ctx=await b.newContext();const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)+' @ '+String(e.stack||'').split('\n').slice(1,3).join(' ')));
  await pg.route('**/fonts.googleapis.com/**',rt=>rt.abort());
  await ctx.addInitScript(([u,k])=>{try{if(!localStorage.getItem('fbo.dir'))localStorage.setItem('fbo.dir',JSON.stringify({url:u,anon:k}));}catch{}},[GW,ANON]);
  await pg.goto(base+'/');await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
  const cfg=await pg.evaluate(()=>({dir:DIR.url,def:SB_DEFAULT.url,sb:sbCfg().url,src:mainDbSource()}));
  ok(cfg.dir===GW&&cfg.def===GW&&cfg.sb===GW&&cfg.src==='device','برنامه با پایگاه اصلی دستگاه: دفتر سازمان‌ها، همگام‌سازی پیش‌فرض و تابع‌ها همه به دروازه می‌روند');
  const sync=await pg.evaluate(async([u,k])=>{try{await sbSignIn(u,k,'boss@example.ir','boss-pass1');
    const f={id:'gwf1',title:'فرم از مرورگر',fields:[{id:'a',type:'text',label:'نام'}]};DB.set('forms',[...DB.get('forms',[]),f]);
    const r=await sbSync({why:"manual"});return {ok:true,r};}catch(e){return {ok:false,m:e.message};}},[GW,ANON]);
  const row=(await q("select data->>'title' t from public.fb_items where coll='forms' and id='gwf1'")).rows[0];
  ok(sync.ok&&row&&row.t==='فرم از مرورگر','همگام‌سازی واقعی برنامه (ورود + ارسال) روی PostgreSQL پایگاه اصلی: '+(sync.m||'ok'));
  // ---- کارت «پایگاه اصلی» در تنظیمات ----
  pg.on('dialog',d=>d.accept());
  await pg.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/settings';});await pg.waitForSelector('.maindb-card',{timeout:10000});
  ok(/تنظیم همین دستگاه/.test(await pg.textContent('.maindb-src')),'کارت پایگاه اصلی منبع فعلی را نشان می‌دهد (تنظیم همین دستگاه)');
  await pg.fill('.maindb-key','');await pg.click('.maindb-test');await pg.waitForSelector('.maindb-msg.ok,.maindb-msg.err',{timeout:10000});
  ok(/دروازهٔ برنامه/.test(await pg.textContent('.maindb-msg'))&&await pg.inputValue('.maindb-key')===ANON,'آزمایش اتصال دروازه را می‌شناسد و کلید عمومی را خودکار پر می‌کند');
  await pg.fill('.maindb-url',base);await pg.click('.maindb-test');await pg.waitForSelector('.maindb-msg.err',{timeout:10000});
  ok(/SQL|پذیرفته|پاسخ/.test(await pg.textContent('.maindb-msg')),'نشانی‌ای که پایگاه اصلی نیست ⇒ پیام خطای روشن: '+(await pg.textContent('.maindb-msg')).slice(0,60));
  await pg.fill('.maindb-url','https//bad host');await pg.click('.maindb-test');await pg.waitForSelector('.maindb-msg.err',{timeout:5000});
  ok(/معتبر نیست/.test(await pg.textContent('.maindb-msg')),'نشانی نامعتبر ⇒ «معتبر نیست»');
  await pg.click('.maindb-link');await pg.waitForSelector('.maindb-linkin');const link=await pg.inputValue('.maindb-linkin');
  await pg.waitForSelector('.maindb-qr svg',{timeout:10000}).catch(()=>{});
  ok(/\?maindb=[\w-]+$/.test(link)&&await pg.$('.maindb-qr svg'),'پیوند و بارکد راه‌اندازی دستگاه‌ها ساخته می‌شود');
  // دستگاه دیگر (بدون تنظیم) پیوند را باز می‌کند
  const ctx2=await b.newContext();const p2=await ctx2.newPage();p2.on('pageerror',e=>errs.push('p2 '+String(e.stack||e).replace(/\s*\n\s*/g,' @ ').slice(0,700)));await p2.route('**/fonts.googleapis.com/**',rt=>rt.abort());
  let asked='';p2.on('dialog',d=>{asked=d.message();d.accept();});
  await p2.goto(link.replace(/^https?:\/\/[^/]+/,base));await p2.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY&&DIR.url!==SB_BUILTIN.url,null,{timeout:20000});
  const d2=await p2.evaluate(()=>({dir:DIR.url,src:mainDbSource(),q:location.search}));
  ok(asked.includes(GW)&&d2.dir===GW&&d2.src==='device'&&!/maindb/.test(d2.q),'پیوند ?maindb= پس از تأیید دستگاه را به همان پایگاه اصلی وصل می‌کند و از نشانی پاک می‌شود');
  // بازگشت به پیش‌فرض
  await p2.evaluate(()=>{DB.set('auth',{on:false});location.hash='#/settings';});await p2.waitForSelector('.maindb-reset');
  await Promise.all([p2.waitForNavigation(),p2.click('.maindb-reset')]);await p2.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
  const d3=await p2.evaluate(()=>({dir:DIR.url,src:mainDbSource(),old:mainDbOld()}));
  ok(d3.src==='builtin'&&d3.dir!==GW&&d3.old.includes(GW),'«بازگشت به پیش‌فرض» تنظیم دستگاه را حذف می‌کند');
  // config.js نسخهٔ منتشرشده
  const ctx3=await b.newContext();const p3=await ctx3.newPage();await p3.route('**/fonts.googleapis.com/**',rt=>rt.abort());
  await p3.route('**/config.js',rt=>rt.fulfill({contentType:'text/javascript',body:`self.FB_CONFIG={mainDb:{url:${JSON.stringify(GW)},anon:${JSON.stringify(ANON)}}};`}));
  await p3.goto(base+'/');await p3.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
  const d4=await p3.evaluate(()=>({dir:DIR.url,src:mainDbSource(),sb:sbCfg().url}));
  ok(d4.dir===GW&&d4.src==='config'&&d4.sb===GW,'config.js (FB_CONFIG.mainDb) پایگاه اصلی همهٔ دستگاه‌های آن نسخه را تعیین می‌کند');
  // تنظیم همگام‌سازی ذخیره‌شده با پایگاه پیشین کنار گذاشته می‌شود
  const d5=await p2.evaluate(([gw])=>{DB.set('supabase',{url:gw,anon:'x',session:{access_token:'t'},filesDown:true});const c=sbCfg();return {url:c.url,sess:!!c.session,fd:c.filesDown};},[GW]);
  ok(d5.url!==GW&&!d5.sess&&d5.fd===true,'تنظیم همگام‌سازی که با پایگاه اصلی پیشین ذخیره شده بود به پایگاه فعلی می‌رود (نشست کهنه کنار گذاشته می‌شود)');
  ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
  await b.close();gw.close();await gw.closeAll();PG.stop();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exitCode=1;process.exit(1);});
