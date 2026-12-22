// کلاینت ساده و ماندگار PostgreSQL روی psql (برای آزمون‌ها، بدون نیاز به npm i pg)؛ پارامترها با \bind (psql ≥ ۱۶) فرستاده می‌شوند.
// query(sql با $1…, params) ← {rows, rowCount}؛ خطا با message و code (SQLSTATE) مانند درایور pg
const {spawn}=require('child_process');
const PSQL=process.env.PSQL||'psql';
function lit(v){ // آرگومان \bind: داخل نقل‌قول تکی؛ ' ← '' و پشت‌خط/سطر نو با نویسهٔ گریز
  return "'"+String(v).replace(/\\/g,'\\\\').replace(/'/g,"''").replace(/\n/g,'\\n').replace(/\r/g,'\\r')+"'";
}
class Psql{
  constructor({host='127.0.0.1',port=5432,user='postgres',database='postgres'}={}){
    this.p=spawn(PSQL,['-X','-q','-A','-t','-h',host,'-p',String(port),'-U',user,'-d',database,'-v','ON_ERROR_STOP=0'],{stdio:['pipe','pipe','pipe']});
    this.buf='';this.q=[];this.chain=Promise.resolve();
    this.p.stdout.setEncoding('utf8');this.p.stdout.on('data',d=>{this.buf+=d;this.pump();});
    this.p.stderr.on('data',()=>{});
  }
  pump(){
    for(;;){const i=this.buf.indexOf('\n__END__|');if(i<0&&!this.buf.startsWith('__END__|'))return;
      const st=this.buf.startsWith('__END__|')?0:i+1,e=this.buf.indexOf('\n',st);if(e<0)return;
      const out=this.buf.slice(0,st?st-1:0),tail=this.buf.slice(st,e);this.buf=this.buf.slice(e+1);
      const w=this.q.shift();if(w)w(out,tail);}
  }
  query(sql,params=[]){
    const run=()=>new Promise((ok,no)=>{
      // پارامتر null در \bind ممکن نیست ⇒ به NULL صریح در خود دستور تبدیل و بقیه دوباره شماره‌گذاری می‌شوند
      const keep=[];const map={};params.forEach((v,i)=>{if(v!==null&&v!==undefined){keep.push(v);map[i+1]=keep.length;}});
      let q=String(sql).replace(/\$(\d+)/g,(m,n)=>map[n]?'$'+map[n]:'NULL').replace(/\s*\n\s*/g,' ').trim().replace(/;$/,'');
      const sel=/^\s*(select|with)\b/i.test(q);if(sel)q=`SELECT coalesce(json_agg(t),'[]'::json) FROM (${q}) t`;
      this.q.push((out,tail)=>{const [,err,rc,code,...msg]=tail.split('|');
        if(err==='true'){const e=new Error(msg.join('|')||'خطای PostgreSQL');e.code=code;return no(e);}
        if(sel){try{const rows=JSON.parse(out.trim()||'[]');return ok({rows,rowCount:rows.length});}catch(x){return no(new Error('خروجی نامعتبر psql: '+out.slice(0,200)));}}
        ok({rows:[],rowCount:Number(rc)||0});});
      this.p.stdin.write(q+(keep.length?' \\bind '+keep.map(v=>lit(typeof v==='object'?JSON.stringify(v):v)).join(' '):' \\bind')+' \\g\n\\echo __END__|:ERROR|:ROW_COUNT|:LAST_ERROR_SQLSTATE|:LAST_ERROR_MESSAGE\n\\unset LAST_ERROR_MESSAGE\n');
    });
    const r=this.chain.then(run,run);this.chain=r.catch(()=>{});return r;
  }
  end(){try{this.p.stdin.end();}catch{}}
}
module.exports={Psql};
