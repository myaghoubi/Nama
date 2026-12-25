// نگهبان SQL دروازه: فقط شکل دستورهایی که خود برنامه و ربات می‌سازند، روی جدول‌های خود برنامه. منبع یکتا؛ tools/botbuild.mjs آن را در bot/nama-bot.js و worker-sql/worker.js می‌گذارد.
/* ── شروع نگهبان SQL ──
   فهرست مجاز است نه فهرست ممنوع: دستور به «اسکلت» تبدیل می‌شود (شناسهٔ نقل‌قول‌شده ⇒ {n}، رشتهٔ ثابت ⇒ ~n~) و اسکلت باید کامل با یکی از شکل‌ها بخواند.
   • جدول‌ها: fb_items، fb_form_cols، fb_files و جدول فرم‌ها frm_*
   • UPDATE/DELETE فقط با شرط کلید؛ fb_items نه DELETE می‌شود نه DROP (حذف در برنامه «نرم» است)
   • شناسه‌ها باید با نقل‌قول همان گویش باشند؛ توضیح، «;»، بک‌اسلش و «?» درون نام/رشته پذیرفته نیست (درایور MySQL «?» را در همه‌جا جایگزین می‌کند)
   • پارامترها فقط مقدار ساده (شیء در mysql2 به SQL تبدیل می‌شود) و به تعداد «?»
   • توابع سمت سرور (fb_signup) فقط با متن دقیق؛ هش آن‌ها در SQL_FN_OK (botbuild از js/15-sync.js می‌افزاید)
   checkSql(type, sql, params, sha256hex) ⇒ '' یا علت رد (انگلیسی کوتاه) */
const SQL_FN_OK = [
  'ab4253cad44076363a1797f6ce859bb2a1335c0b83e8198f3c6efe9c6c2a621f',
  '664f71368bca3e5bfad41da4525100c22c43f88ee57b0781083c8ace8c720d79',
  'e055993ca836fa3b861d5febdd1e944e80469c33d6779f016d2b80b0a2798c21',
  '0276c7d17ee8391386128ddad9d3355079bc024c6c070cc21ea7a3e4fc0c9266'
];
const SQL_FIXED = new Set([
  'select 1 as x', 'select 1 as n', 'select 1 as x from dual', 'select 1 as n from dual',
  'select public.fb_signup(?::text, ?::jsonb) as r', 'select public.fb_signup_multi(?::jsonb, ?::jsonb) as r', 'select public.fb_signup(?, ?) as r', 'select public.fb_signup_multi(?, ?) as r',
  'select count(*) as n from information_schema.tables where table_schema = current_schema()', 'select count(*) as n from information_schema.tables where table_schema = database()',
  "select count(*) as n from information_schema.tables where table_type = 'base table'", "select count(*) as n from sqlite_master where type = 'table' and name not like 'sqlite_%'", 'select count(*) as n from user_tables',
  'select pg_database_size(current_database()) as n', 'select coalesce(sum(data_length + index_length),0) as n from information_schema.tables where table_schema = database()',
  'select sum(cast(reserved_page_count as bigint)) * 8192 as n from sys.dm_db_partition_stats', 'select page_count * page_size as n from pragma_page_count(), pragma_page_size()', 'select nvl(sum(bytes),0) as n from user_segments',
  'select sum(case when max_bytes > 0 then max_bytes - bytes end) as n from user_ts_quotas', 'select sum(cast(case when max_size > 0 then max_size - size end as bigint)) * 8192 as n from sys.database_files where type = 0'
]);
const SQL_RE = (() => {
  const I = '\\{\\d+\\}', S = '~\\d+~', list = x => `${x}(?:,${x})*`, P = `(?:\\?(?:::jsonb)?|to_(?:date|timestamp)\\(\\?,${S}\\))`;
  const C = `${I}(?:(?:=|>=| like ?)(?:\\?|${S}|\\d)| in\\(\\?(?:,\\?)*\\))`, W = `${C}(?: ?and ${C})*`;
  const ty = '(?:text|longtext|clob|n?varchar\\((?:\\d+|max)\\)|varchar2\\(\\d+(?: char)?\\)|smallint|integer|int|bigint|tinyint|bit|boolean|jsonb|real|float|double precision|double|binary_double|(?:number|numeric|decimal)(?:\\(\\d+(?:,\\d+)?\\))?|datetime2?|date|timestamp|time)';
  const def = `${I} ${ty}(?: ?default 0)?(?: ?not null)?(?: ?primary key)?`, R = s => new RegExp('^' + s + '$');
  return {
    select: R(`select(?: (?:distinct )?${list(I)} |\\*| count\\(\\*\\)as n )from (${I})(?: where (?:${W}|${I} in\\(select ${I} from (${I}) where ${W}\\)))?(?: ?order by ${list(I)})?(?: ?limit\\?offset\\?| ?offset\\?rows fetch next\\?rows only)?`),
    insert: R(`insert into (${I})\\((${list(I)})\\)values\\((${list(P)})\\)(?:on conflict\\(${list(I)}\\)do (?:nothing|update set ${list(`${I}=excluded\\.${I}`)}))?`),
    update: R(`update (${I}) set ${list(`${I}=${P}`)} ?where (${W})`),
    delete: R(`delete from (${I}) where (${W})`),
    delCols: R(`delete from (${I}) where (${I})=\\?or (${I})=\\?`),
    table: R(`create table (${I})\\((${list(def)})(?:,primary key\\(${list(I)}\\))?\\)`),
    add: R(`alter table (${I}) add ?(?:column )?\\(?(${I}) (${ty})\\)?`),
    rename: R(`alter table (${I}) rename column (${I}) to (${I})`),
    spRename: R(`exec sp_rename (${S}),(${S}),(${S})`),
    drop: R(`drop table (?:if exists )?(${I})(?: purge)?`),
    index: R(`create index (${I}) on (${I})\\(${list(`${I}(?:\\(191\\))?`)}\\)`),
    dropIndex: R(`drop index (${I})(?: on (${I}))?`)
  };
})();
function checkSql(type, sql, params, sha) {
  if (typeof sql !== 'string' || sql.length > 4e5) return 'statement is missing or too long';
  const p = params == null ? [] : params;
  if (!Array.isArray(p) || p.some(v => v !== null && !['string', 'number', 'boolean'].includes(typeof v))) return 'parameters must be plain values';
  if ((type === 'postgres' || type === 'pg') && !p.length && SQL_FN_OK.includes(sha(sql.trim()))) return '';
  // اسکلت
  const [qo, qc] = type === 'mysql' ? ['`', '`'] : type === 'mssql' ? ['[', ']'] : ['"', '"'], ids = [], strs = []; let sk = '';
  for (let i = 0; i < sql.length;) {
    const ch = sql[i], q = ch === qo ? qc : ch === "'" ? "'" : '';
    if (!q) { if (!/[\w\s(),=>*?:.]/.test(ch) || ch > '~') { if (SQL_FIXED.has(sql.replace(/\s+/g, ' ').trim().toLowerCase())) return ''; return 'unexpected character'; } sk += ch; i++; continue; }
    let v = ''; for (i++; ; i++) { if (i >= sql.length) return 'unterminated quote'; if (sql[i] === q) { if (sql[i + 1] === q) { v += q; i++; continue; } i++; break; } v += sql[i]; }
    if (!v || /[\x00-\x1f]/.test(v) || (v.includes('?') && type !== 'sqlite')) return 'name or text is not allowed';
    if (q === "'" && ch === "'") { if (type !== 'mssql' && !/^[\w @:.%\/-]*$/.test(v)) return 'text is not allowed'; sk += `~${strs.push(v) - 1}~`; }
    else { if (v.length > 128) return 'name is too long'; sk += `{${ids.push(v) - 1}}`; }
  }
  sk = sk.replace(/\s+/g, ' ').trim().toLowerCase();
  if (p.length !== (sk.match(/\?/g) || []).length) return 'parameter count does not match';
  if (SQL_FIXED.has(sql.replace(/\s+/g, ' ').trim().toLowerCase())) return '';
  sk = sk.replace(/ ?(>=|::|[(),=?*]) ?/g, '$1');
  const id = t => ids[Number(t.slice(1, -1))], str = t => strs[Number(t.slice(1, -1))], frm = n => /^frm_[a-z0-9_]+$/.test(n), own = n => frm(n) || n === 'fb_items' || n === 'fb_form_cols' || n === 'fb_files', ix = n => /^ix_\w+$/.test(n);
  const NOT = 'table is not allowed', keyed = (t, w) => { const eq = new Set([...w.matchAll(/(\{\d+\})=\?/g)].map(m => id(m[1]))); return (frm(t) ? ['rec_id'] : t === 'fb_items' ? ['coll', 'id'] : t === 'fb_files' ? ['id'] : ['form_id']).every(k => eq.has(k)); };
  let m;
  if ((m = SQL_RE.select.exec(sk))) return own(id(m[1])) && (!m[2] || own(id(m[2]))) ? '' : NOT;
  if ((m = SQL_RE.insert.exec(sk))) return !own(id(m[1])) ? NOT : m[2].split(',').length === (m[3].match(/\?/g) || []).length ? '' : 'column count does not match';
  if ((m = SQL_RE.update.exec(sk))) return !own(id(m[1])) ? NOT : keyed(id(m[1]), m[2]) ? '' : 'the key condition is missing';
  if ((m = SQL_RE.delete.exec(sk))) return !own(id(m[1])) || id(m[1]) === 'fb_items' ? NOT : keyed(id(m[1]), m[2]) ? '' : 'the key condition is missing';
  if ((m = SQL_RE.delCols.exec(sk))) return id(m[1]) === 'fb_form_cols' && id(m[2]) === 'form_id' && id(m[3]) === 'form_id' ? '' : NOT;
  if ((m = SQL_RE.table.exec(sk))) return own(id(m[1])) ? '' : NOT;
  if ((m = SQL_RE.add.exec(sk))) return frm(id(m[1])) || (id(m[1]) === 'fb_items' && id(m[2]) === 'sys') ? '' : NOT;
  if ((m = SQL_RE.rename.exec(sk))) return frm(id(m[1])) && id(m[2]) !== 'rec_id' ? '' : NOT;
  if (type === 'mssql' && (m = SQL_RE.spRename.exec(sk))) return /^frm_[a-z0-9_]+\.(?!rec_id$)[^\[\]]+$/.test(str(m[1])) && str(m[3]) === 'COLUMN' ? '' : NOT;
  if ((m = SQL_RE.drop.exec(sk))) return frm(id(m[1])) ? '' : NOT;
  if ((m = SQL_RE.index.exec(sk))) return (id(m[1]) === 'fb_items_upd' && id(m[2]) === 'fb_items') || (ix(id(m[1])) && frm(id(m[2]))) ? '' : NOT;
  if ((m = SQL_RE.dropIndex.exec(sk))) return ix(id(m[1])) && (!m[2] || frm(id(m[2]))) ? '' : NOT;
  return 'statement form is not allowed';
}
/* ── پایان نگهبان SQL ── */
export { checkSql, SQL_FN_OK };
