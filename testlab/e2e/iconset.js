// 1.104.1: هر آیکونی که کد برنامه با ic('…') یا inl('…') یا نماد ثابت (TYPE_ICON، PORTAL_BLOCKS، PG_LAYOUT، FD_LAYOUT، SYS_ICONS…) به کار می‌برد باید
// در مجموعهٔ آیکون‌های داخلی (icons.js) یا مجموعهٔ inl (js/02) باشد؛ وگرنه دکمه بدون نماد دیده می‌شود (گزارش: دکمهٔ «داده‌های موارد هم‌نوع» در طراحی پورتال).
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
if(path.resolve(ROOT)!==path.resolve(__dirname,'../..')){ok(true,'skipped on obfuscated build');return;}
const ctx={window:{},document:{}};vm.runInNewContext(fs.readFileSync(path.join(ROOT,'icons.js'),'utf8'),ctx);
const have=new Set(Object.keys(ctx.window.lucide.icons));
ok(have.size>100,`icons.js: ${have.size} icons`);
const js=fs.readdirSync(path.join(ROOT,'js')).filter(f=>f.endsWith('.js')).map(f=>[f,fs.readFileSync(path.join(ROOT,'js',f),'utf8')]);
const inlSrc=(js.find(([f])=>f==='02-fields.js')||[])[1]||'';
const inlAt=inlSrc.indexOf('const inl='),inlSet=new Set([...inlSrc.slice(Math.max(0,inlAt-4000),inlAt+4000).matchAll(/([a-z][a-z0-9-]*):'<(?:path|svg|circle|line|polyline|rect)/g)].map(m=>m[1]));
const miss=new Map(),add=(n,f)=>{if(!have.has(n)){if(!miss.has(n))miss.set(n,new Set());miss.get(n).add(f);}};
for(const [f,s] of js){
  for(const m of s.matchAll(/\bic\('([a-z][a-z0-9-]*)'\)/g))add(m[1],f);
  for(const m of s.matchAll(/\binl\('([a-z][a-z0-9-]*)'/g))if(!inlSet.has(m[1]))add(m[1],f);
  // جدول‌های [کلید، برچسب، آیکون]
  for(const t of ['PORTAL_BLOCKS','PG_LAYOUT','FD_LAYOUT','SYS_PARTS']){const b=s.match(new RegExp('const '+t+'=\\[([\\s\\S]*?)\\];'));if(b)for(const m of b[1].matchAll(/\['[^']*','[^']*','([a-z][a-z0-9-]*)'/g))add(m[1],f+' '+t);}
  for(const t of ['TYPE_ICON']){const b=s.match(new RegExp('const '+t+'=\\{([^}]*)\\}'));if(b)for(const m of b[1].matchAll(/:'([a-z][a-z0-9-]*)'/g))add(m[1],f+' '+t);}
  {const b=s.match(/const SYS_ICONS=\[([^\]]*)\]/);if(b)for(const m of b[1].matchAll(/'([a-z][a-z0-9-]*)'/g))add(m[1],f+' SYS_ICONS');}
}
ok(!miss.size,'every icon used by the app exists in the built-in icon set'+(miss.size?': '+[...miss].map(([n,fs])=>`${n} (${[...fs].join(', ')})`).join('؛ '):''));
