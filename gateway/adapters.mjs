// اتصال به پایگاه‌داده‌ها. هر آداپتر: { q(sql, params) → {rows, changes}, close() } با نشانگر «?»
// درایورها (pg, mysql2, mssql, oracledb) فقط هنگام نیاز بارگذاری می‌شوند: npm i <driver>
import path from 'node:path';
import fs from 'node:fs';

export const TYPES = {
  oracle:   { label: 'Oracle',            port: 1521, driver: 'oracledb' },
  mssql:    { label: 'SQL Server',        port: 1433, driver: 'mssql' },
  mysql:    { label: 'MySQL / MariaDB',   port: 3306, driver: 'mysql2' },
  postgres: { label: 'PostgreSQL',        port: 5432, driver: 'pg' },
  sqlite:   { label: 'SQLite (فایل روی سرور دروازه)', port: 0, driver: 'node:sqlite' },
};

export function parseConn(type, conn) {
  if (type === 'sqlite') {
    const name = String(conn || '').replace(/^sqlite:\/*/, '').replace(/[^\w.\-]/g, '_') || 'fb.db';
    return { file: name };
  }
  let u; try { u = new URL(conn); } catch { throw new Error('رشتهٔ اتصال معتبر نیست'); }
  const db = decodeURIComponent(u.pathname.replace(/^\//, ''));
  return { host: u.hostname, port: Number(u.port) || TYPES[type].port, user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), db, params: Object.fromEntries(u.searchParams) };
}
export const hostOf = (type, conn) => type === 'sqlite' ? '' : parseConn(type, conn).host;

async function load(name) {
  try { return await import(name); }
  catch { throw new Error(`درایور «${name}» روی سرور دروازه نصب نیست (npm i ${name})`); }
}
const numbered = (sql, mk) => { let i = 0; return sql.replace(/\?/g, () => mk(++i)); };
const isSel = s => /^\s*select/i.test(s);

export async function connect(type, conn, opt = {}) {
  const c = parseConn(type, conn);
  if (type === 'sqlite') {
    if (!opt.allowSqlite) throw new Error('SQLite روی این دروازه فعال نیست (ALLOW_SQLITE=1)');
    const { DatabaseSync } = await import('node:sqlite');
    fs.mkdirSync(opt.dataDir || '.', { recursive: true });
    const db = new DatabaseSync(path.join(opt.dataDir || '.', c.file));
    return { type, dialect: 'limit', async q(sql, p = []) { const st = db.prepare(sql); if (isSel(sql)) return { rows: st.all(...p), changes: 0 }; const r = st.run(...p); return { rows: [], changes: Number(r.changes) }; }, async close() { db.close(); } };
  }
  if (type === 'postgres') {
    const pg = (await load('pg')).default; const pool = new pg.Pool({ host: c.host, port: c.port, user: c.user, password: c.password, database: c.db, max: 5, connectionTimeoutMillis: 15000, ssl: c.params.sslmode && c.params.sslmode !== 'disable' ? { rejectUnauthorized: c.params.sslmode === 'verify-full' } : undefined });
    return { type, dialect: 'limit', async q(sql, p = []) { const r = await pool.query(numbered(sql, n => '$' + n), p); return { rows: r.rows || [], changes: r.rowCount || 0 }; }, async close() { await pool.end(); } };
  }
  if (type === 'mysql') {
    const my = await load('mysql2/promise'); const pool = my.createPool({ host: c.host, port: c.port, user: c.user, password: c.password, database: c.db, connectionLimit: 5, connectTimeout: 15000, charset: 'utf8mb4', ssl: c.params.ssl === 'true' ? {} : undefined });
    return { type, dialect: 'limit', async q(sql, p = []) { const [r] = await pool.query(sql, p); return Array.isArray(r) ? { rows: r, changes: 0 } : { rows: [], changes: r.affectedRows || 0 }; }, async close() { await pool.end(); } };
  }
  if (type === 'mssql') {
    const m = (await load('mssql')).default; const pool = await new m.ConnectionPool({ server: c.host, port: c.port, user: c.user, password: c.password, database: c.db, connectionTimeout: 15000, options: { encrypt: c.params.encrypt !== 'false', trustServerCertificate: c.params.trustServerCertificate === 'true' } }).connect();
    return { type, dialect: 'offset', async q(sql, p = []) { const rq = pool.request(); p.forEach((v, i) => rq.input('p' + (i + 1), v)); const r = await rq.query(numbered(sql, n => '@p' + n)); return { rows: r.recordset || [], changes: (r.rowsAffected && r.rowsAffected[0]) || 0 }; }, async close() { await pool.close(); } };
  }
  if (type === 'oracle') {
    const o = (await load('oracledb')).default; o.outFormat = o.OUT_FORMAT_OBJECT; o.fetchAsString = [o.CLOB];
    const pool = await o.createPool({ user: c.user, password: c.password, connectString: `${c.host}:${c.port}/${c.db}`, poolMax: 5 });
    return { type, dialect: 'offset', async q(sql, p = []) { const cn = await pool.getConnection(); try { const r = await cn.execute(numbered(sql, n => ':' + n), p, { autoCommit: true }); return { rows: (r.rows || []).map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k.toLowerCase(), v]))), changes: r.rowsAffected || 0 }; } finally { await cn.close(); } }, async close() { await pool.close(0); } };
  }
  throw new Error('نوع پایگاه‌داده پشتیبانی نمی‌شود');
}

// ساخت جدول‌ها (در صورت نبود)
export async function initSchema(a) {
  const T = {
    sqlite:   ['TEXT', 'TEXT', 'INTEGER'], postgres: ['TEXT', 'TEXT', 'SMALLINT'], mysql: ['LONGTEXT', 'TEXT', 'SMALLINT'],
    mssql:    ['NVARCHAR(MAX)', 'NVARCHAR(MAX)', 'SMALLINT'], oracle: ['CLOB', 'CLOB', 'NUMBER(1)'],
  }[a.type];
  const vc = a.type === 'oracle' ? 'VARCHAR2' : a.type === 'mssql' ? 'NVARCHAR' : 'VARCHAR';
  const ddl = `CREATE TABLE fb_items (coll ${vc}(64) NOT NULL, id ${vc}(300) NOT NULL, data ${T[0]}, deleted ${T[2]} DEFAULT 0 NOT NULL, updated_at ${vc}(30) NOT NULL, PRIMARY KEY (coll, id))`;
  const idx = 'CREATE INDEX fb_items_upd ON fb_items (updated_at)';
  const tryRun = async s => { try { await a.q(s); } catch (e) { return e; } };
  if (a.type === 'sqlite' || a.type === 'postgres') { await a.q(ddl.replace('CREATE TABLE', 'CREATE TABLE IF NOT EXISTS')); await a.q(idx.replace('CREATE INDEX', 'CREATE INDEX IF NOT EXISTS')); return; }
  if (a.type === 'mysql') { await a.q(ddl.replace('CREATE TABLE', 'CREATE TABLE IF NOT EXISTS')); await tryRun(idx); return; }
  if (a.type === 'mssql') { await a.q(`IF OBJECT_ID('fb_items','U') IS NULL BEGIN ${ddl}; ${idx}; END`); return; }
  if (a.type === 'oracle') { const e = await tryRun(ddl); if (e && !/ORA-00955/.test(e.message)) throw e; await tryRun(idx); }
}
export const pageSql = (a, limit, off) => a.dialect === 'limit' ? { sql: ' LIMIT ? OFFSET ?', p: [limit, off] } : { sql: ' OFFSET ? ROWS FETCH NEXT ? ROWS ONLY', p: [off, limit] };
