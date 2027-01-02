// ربات پیام‌رسان: «مقادیر دامنه»ی کاربر واردشده روی گزینه‌های فرم و رکوردهای Lookup
const path=require('path'),ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),{effField,domRecs}=require(path.join(ROOT,'bot/nama-bot.js'));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const D={domains:new Map([{id:'fac',org:true,items:[{key:'1',value:'مهندسی'},{key:'2',value:'علوم'}]},{id:'dep',parent:'fac',items:[{key:'1',value:'برق',parents:['1']},{key:'2',value:'فیزیک',parents:['2']}]}].map(d=>[d.id,d]))};
const f={id:'g',type:'select',domainId:'dep'},form={id:'s',fields:[f]},u={id:'u',dom:{fac:['1']}},recs=[{id:'a',data:{g:'برق'}},{id:'b',data:{g:'فیزیک'}},{id:'c',data:{}}];
const e=effField(D,form,f,{},u);
ok(e.options.join()==='برق'&&e.required===true&&!e.domainId,'restricted user gets only allowed options (sub-unit rule) and the field is required');
ok(effField(D,form,f,{},null)===f&&effField(D,form,f,{},{id:'x'})===f,'anonymous chat and unrestricted user are unchanged');
ok(domRecs(D,u,form,recs).map(r=>r.id).join()==='a'&&domRecs(D,null,form,recs).length===3,'lookup records are filtered');
