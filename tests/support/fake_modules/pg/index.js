// جایگزین آزمایشی ماژول «pg» (Client و Pool) روی psql — فقط برای اجرای دروازه و Worker واقعی در آزمون‌ها
const {Psql}=require('../../psql.cjs');
const cfg=o=>{if(o&&o.connectionString){const u=new URL(o.connectionString);return {host:u.hostname,port:Number(u.port)||5432,user:decodeURIComponent(u.username)||'postgres',database:u.pathname.slice(1)||'postgres'};}
  return {host:o.host||'127.0.0.1',port:Number(o.port)||5432,user:o.user||'postgres',database:o.database||'postgres'};};
class Client{constructor(o){this.c=cfg(o||{});}async connect(){this.p=new Psql(this.c);}async query(s,p){return this.p.query(s,p);}async end(){this.p&&this.p.end();}}
class Pool{constructor(o){this.p=new Psql(cfg(o||{}));}async query(s,p){return this.p.query(s,p);}async end(){this.p.end();}}
module.exports={Client,Pool,default:{Client,Pool}};module.exports.default=module.exports;
