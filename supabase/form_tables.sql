-- جدول جداگانه برای هر فرم (Supabase ← SQL Editor ← اجرا؛ بعد از schema.sql)
-- برنامه همچنان فقط در fb_items می‌نویسد؛ تریگرها از روی آن برای هر فرم جدولی به نام frm_<شناسهٔ فرم>
-- می‌سازند که ستون‌هایش همان «نام فیلدها»ست و هر رکورد یک سطر. جدول‌ها فقط خواندنی‌اند (RLS: فقط select برای کاربران واردشده).
--  • فیلد جدید ⇒ ستون جدید؛ تغییر برچسب فیلد ⇒ تغییر نام ستون؛ فیلد حذف‌شده ⇒ ستون و داده‌اش می‌ماند.
--  • رکورد حذف‌شده در برنامه ⇒ سطرش هم حذف می‌شود. حذف فرم (تکی یا جمعی) ⇒ جدولش و نگاشت ستون‌هایش (fb_form_cols) هم پاک می‌شود.
--  • از 1.110.0: «نوع ستون» دلخواه فیلد (dbt)، شاخص برای فیلدهای کلید (key)، یکتا (uniq) و شاخص‌دار (idx). اجرای دوبارهٔ همین فایل، پایگاه‌های قبلی را ارتقا می‌دهد.
--  • انواع خودکار: number→numeric، boolean→boolean، subform/file/checkboxes و مانند آن→jsonb، بقیه→text.

create table if not exists public.fb_form_cols (
  form_id   text not null,
  field_id  text not null,
  col_name  text not null,
  label     text,
  col_type  text not null,
  ord       int  not null default 0,
  primary key (form_id, field_id),
  unique (form_id, col_name)
);
alter table public.fb_form_cols enable row level security;
drop policy if exists fb_cols_read on public.fb_form_cols;
create policy fb_cols_read on public.fb_form_cols for select to authenticated using (true);

create or replace function public.fb_tbl(fid text) returns text language sql immutable
set search_path = public as $$ select 'frm_' || regexp_replace(lower(fid), '[^a-z0-9_]', '_', 'g') $$;

-- نام ستون از برچسب فیلد (حداکثر ۶۳ بایت در Postgres؛ اینجا ۵۴ بایت تا جا برای پسوند یکتاسازی بماند)
create or replace function public.fb_colname(lbl text) returns text language plpgsql immutable
set search_path = public as $$
declare s text := btrim(regexp_replace(coalesce(lbl, ''), '[\x01-\x1f"]', '', 'g'));
begin
  if s = '' then s := 'field'; end if;
  while octet_length(s) > 54 loop s := left(s, length(s) - 1); end loop;
  return s;
end $$;

create or replace function public.fb_coltype(t text) returns text language sql immutable
set search_path = public as $$
  select case
    when t in ('number','money') then 'numeric'
    when t = 'boolean' then 'boolean'
    when t in ('subform','file','checkboxes','multiselect','imagecheckbox','imagecheckboxes','signature') then 'jsonb'
    else 'text' end $$;

-- نوع ستون یک فیلد: انتخاب کاربر (dbt) یا خودکار — همتای dbtOf/dbPhys در برنامه
create or replace function public.fb_coltype_f(fld jsonb) returns text language plpgsql immutable
set search_path = public as $$
declare x jsonb := fld->'dbt'; t text := fld->>'type'; k text; n int; s int; ok text[];
begin
  if x is null or jsonb_typeof(x) <> 'object' then return public.fb_coltype(t); end if;
  k := x->>'t';
  ok := case
    when t in ('number','money','range','rating') then array['int','big','dec','float','str','text']
    when t = 'boolean' then array['bool','int','str']
    when t in ('jdate','date') then array['date','dt','str','text']
    when t = 'time' then array['time','str','text']
    when t in ('checkboxes','file','geo','subform','lookup','user') then array['json','text']
    else array['str','text','int','big','dec','float','date'] end;
  if k is null or not k = any(ok) then return public.fb_coltype(t); end if;
  n := case when (x->>'n') ~ '^[0-9]{1,6}$' then (x->>'n')::int end;
  s := case when (x->>'s') ~ '^[0-9]{1,6}$' then (x->>'s')::int end;
  return case k
    when 'str' then 'varchar(' || greatest(1, least(4000, coalesce(n, 255))) || ')'
    when 'int' then 'integer' when 'big' then 'bigint'
    when 'dec' then 'numeric(' || greatest(1, least(38, coalesce(n, 18))) || ',' || least(coalesce(s, 2), greatest(1, least(38, coalesce(n, 18)))) || ')'
    when 'float' then 'double precision' when 'bool' then 'boolean' when 'date' then 'date'
    when 'dt' then 'timestamp' when 'time' then 'time' when 'json' then 'jsonb' else 'text' end;
end $$;

-- تبدیل‌های امن: مقدار ناسازگار ⇒ null
create or replace function public.fb_latin(t text) returns text language sql immutable
set search_path = public as $$ select translate(t, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789') $$;
create or replace function public.fb_num(t text, p int, s int, lim numeric) returns numeric language plpgsql immutable
set search_path = public as $$
declare v text := replace(regexp_replace(public.fb_latin(t), '[,٬\s]', '', 'g'), '٫', '.'); n numeric;
begin
  if v = 'true' then v := '1'; elsif v = 'false' then v := '0'; end if;
  if v !~ '^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]{1,3})?$' then return null; end if;
  n := v::numeric;
  if s is not null then n := round(n, s); end if;
  if p is not null and abs(n) >= power(10::numeric, p - s) then return null; end if;
  if lim is not null and abs(n) > lim then return null; end if;
  return n;
exception when others then return null;
end $$;
-- تاریخ «سال-ماه-روز»؛ سال ۱۲۰۰ تا ۱۵۹۹ شمسی است و به میلادی تبدیل می‌شود
create or replace function public.fb_jdays(y int, m int, d int) returns int language sql immutable
set search_path = public as $$ select 365*(y+1595) + ((y+1595)/33)*8 + (((y+1595)%33)+3)/4 + d + case when m < 7 then (m-1)*31 else (m-7)*30+186 end $$;
create or replace function public.fb_ts(t text) returns timestamp language plpgsql immutable
set search_path = public as $$
declare a text[] := regexp_match(public.fb_latin(t), '^\s*([0-9]{4})[-/]([0-9]{1,2})[-/]([0-9]{1,2})(?:[T ]([0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?))?'); y int; m int; d int; dt date;
begin
  if a is null then return null; end if;
  y := a[1]::int; m := a[2]::int; d := a[3]::int;
  if m not between 1 and 12 or d not between 1 and 31 then return null; end if;
  if y >= 1200 and y < 1600 then dt := date '2024-03-20' + (public.fb_jdays(y, m, d) - public.fb_jdays(1403, 1, 1));
  else dt := make_date(y, m, d); end if;
  return dt + coalesce(a[4], '00:00')::time;
exception when others then return null;
end $$;
create or replace function public.fb_time(t text) returns time language plpgsql immutable
set search_path = public as $$
begin
  if public.fb_latin(t) !~ '^\s*([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?\s*$' then return null; end if;
  return trim(public.fb_latin(t))::time;
exception when others then return null;
end $$;

-- عبارت استخراج مقدار یک فیلد از رکورد با تبدیل امن (مقدار نامعتبر ⇒ null، نه خطا)
create or replace function public.fb_expr(ctype text, e text) returns text language sql immutable
set search_path = public as $$
  select case
    when ctype = 'numeric' then format('case when jsonb_typeof(%1$s)=''number'' then (%1$s#>>''{}'')::numeric when (%1$s#>>''{}'') ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (%1$s#>>''{}'')::numeric end', e)
    when ctype = 'boolean' then format('case when jsonb_typeof(%1$s)=''boolean'' then (%1$s#>>''{}'')::boolean end', e)
    when ctype = 'jsonb'   then e
    when ctype = 'integer' then format('public.fb_num(%s#>>''{}'',null,0,2147483647)::integer', e)
    when ctype = 'bigint' then format('public.fb_num(%s#>>''{}'',null,0,9223372036854775807)::bigint', e)
    when ctype = 'double precision' then format('public.fb_num(%s#>>''{}'',null,null,null)::double precision', e)
    when ctype like 'numeric(%' then format('public.fb_num(%s#>>''{}'',%s,%s,null)', e, substring(ctype from '\((\d+),'), substring(ctype from ',(\d+)\)'))
    when ctype like 'varchar(%' then format('left(nullif(%s#>>''{}'',''''),%s)', e, substring(ctype from '\((\d+)\)'))
    when ctype = 'date' then format('public.fb_ts(%s#>>''{}'')::date', e)
    when ctype = 'timestamp' then format('public.fb_ts(%s#>>''{}'')', e)
    when ctype = 'time' then format('public.fb_time(%s#>>''{}'')', e)
    else format('case when jsonb_typeof(%1$s)=''string'' then %1$s#>>''{}'' when %1$s is not null and jsonb_typeof(%1$s)<>''null'' then %1$s::text end', e)
  end $$;

-- یک رکورد را در جدول فرمش درج/به‌روز/حذف می‌کند
create or replace function public.fb_mat_record(item_id text) returns void language plpgsql
set search_path = public as $$
declare
  fid text := split_part(item_id, '/', 1);
  rid text := substr(item_id, length(split_part(item_id, '/', 1)) + 2);
  tbl text := public.fb_tbl(split_part(item_id, '/', 1));
  it  public.fb_items;
  r   record; e text; cols text := ''; exprs text := ''; upd text := '';
begin
  select * into it from public.fb_items where coll = 'records' and id = item_id;
  if not found or it.deleted then
    if to_regclass('public.' || quote_ident(tbl)) is not null then
      execute format('delete from public.%I where rec_id = %L', tbl, rid);
    end if;
    return;
  end if;
  if to_regclass('public.' || quote_ident(tbl)) is null then
    perform public.fb_sync_form(fid);          -- ساخت جدول (و درج همهٔ رکوردها، از جمله همین رکورد)
    return;
  end if;
  for r in select field_id, col_name, col_type from public.fb_form_cols where form_id = fid order by ord loop
    e := format('(i.data->''rec''->''data''->%L)', r.field_id);
    cols  := cols  || format(',%I', r.col_name);
    exprs := exprs || ',' || public.fb_expr(r.col_type, e);
    upd   := upd   || format(',%I=excluded.%I', r.col_name, r.col_name);
  end loop;
  execute format(
    'insert into public.%I (rec_id,created_at,updated_at%s) select %L, case when (i.data->''rec''->>''createdAt'') ~ ''^[0-9]+$'' then to_timestamp((i.data->''rec''->>''createdAt'')::numeric/1000) end, i.updated_at%s from public.fb_items i where i.coll=''records'' and i.id=%L on conflict (rec_id) do update set created_at=excluded.created_at, updated_at=excluded.updated_at%s',
    tbl, cols, rid, exprs, item_id, upd);
end $$;

-- شاخص‌های جدول فرم: کلید (تکی یا مرکب) ⇒ یک شاخص ‎@key، یکتا/شاخص ⇒ شاخص تک‌ستونی. ثبت در fb_form_cols با form_id = ‎@ix/<فرم> (label = امضا).
-- شاخص عمداً UNIQUE نیست: یکتایی را برنامه هنگام ثبت می‌سنجد و ثبت هم‌زمان دو دستگاه آفلاین نباید سطر را از جدول بیندازد.
create or replace function public.fb_sync_indexes(fid text, f jsonb) returns void language plpgsql
set search_path = public as $$
declare tbl text := public.fb_tbl(fid); r record; nm text; n_key int;
  sc text[] := array['text','number','money','email','tel','url','select','radio','imageradio','jdate','date','time','range','rating'];
begin
  select count(*) into n_key from jsonb_array_elements(coalesce(f->'fields','[]'::jsonb)) e where e->>'key' = 'true';
  create temp table if not exists fb_ix_want(id text, sig text, cols text) on commit drop;
  truncate fb_ix_want;
  insert into fb_ix_want
    select '@key', string_agg(c.field_id || ':' || c.col_type, '+' order by c.ord), string_agg(quote_ident(c.col_name), ',' order by c.ord)
      from jsonb_array_elements(coalesce(f->'fields','[]'::jsonb)) e join public.fb_form_cols c on c.form_id = fid and c.field_id = e->>'id'
      where e->>'key' = 'true' and e->>'type' = any(sc) having count(*) > 0 and count(*) = n_key
    union all
    select c.field_id, c.field_id || ':' || c.col_type, quote_ident(c.col_name)
      from jsonb_array_elements(coalesce(f->'fields','[]'::jsonb)) e join public.fb_form_cols c on c.form_id = fid and c.field_id = e->>'id'
      where e->>'type' = any(sc) and coalesce(e->>'key','') <> 'true' and (e->>'uniq' = 'true' or e->>'idx' = 'true');
  for r in select c.field_id, c.col_name from public.fb_form_cols c where c.form_id = '@ix/' || fid
      and not exists (select 1 from fb_ix_want w where w.id = c.field_id and w.sig = c.label) loop
    execute format('drop index if exists public.%I', r.col_name);
    delete from public.fb_form_cols where form_id = '@ix/' || fid and field_id = r.field_id;
  end loop;
  for r in select w.* from fb_ix_want w where not exists (select 1 from public.fb_form_cols c where c.form_id = '@ix/' || fid and c.field_id = w.id) loop
    nm := 'ix_' || substr(md5(fid || '|' || r.id), 1, 16);
    begin
      execute format('create index if not exists %I on public.%I (%s)', nm, tbl, r.cols);
      insert into public.fb_form_cols(form_id, field_id, col_name, label, col_type, ord) values ('@ix/' || fid, r.id, nm, r.sig, 'index', 0);
    exception when others then raise warning 'fb_sync_indexes(%/%): %', fid, r.id, sqlerrm;
    end;
  end loop;
end $$;

-- جدول فرم را بر اساس فیلدهای فعلی می‌سازد/به‌روز می‌کند و رکوردهای موجود را دوباره درج می‌کند
create or replace function public.fb_sync_form(fid text) returns void language plpgsql
set search_path = public as $$
declare
  f jsonb; tbl text := public.fb_tbl(fid); fld record; m public.fb_form_cols;
  want text; nm text; n int; ct text; fieldid text; ri record; had boolean;
begin
  select data into f from public.fb_items where coll = 'forms' and id = fid and not deleted;
  if f is null then return; end if;
  if to_regclass('public.' || quote_ident(tbl)) is null then
    execute format('create table public.%I (rec_id text primary key, created_at timestamptz, updated_at timestamptz)', tbl);
    execute format('alter table public.%I enable row level security', tbl);
    execute format('create policy fb_read on public.%I for select to authenticated using (true)', tbl);
  end if;
  execute format('comment on table public.%I is %L', tbl, coalesce(f->>'title', fid));
  for fld in select e.value as v, e.ordinality as o from jsonb_array_elements(coalesce(f->'fields', '[]'::jsonb)) with ordinality e loop
    fieldid := fld.v->>'id';
    continue when fieldid is null or coalesce(fld.v->>'type','') in ('heading','divider','section','info','html');
    want := public.fb_colname(fld.v->>'label'); ct := public.fb_coltype_f(fld.v);
    select * into m from public.fb_form_cols where form_id = fid and field_id = fieldid;
    had := found;
    if had and m.col_type <> ct then -- نوع ستون عوض شده: ستون قبلی با نام پشتیبان می‌ماند، ستون تازه از رکوردها پر می‌شود
      nm := m.col_name; while octet_length(nm) > 36 loop nm := left(nm, length(nm) - 1); end loop;
      execute format('alter table public.%I rename column %I to %I', tbl, m.col_name, nm || '_old_' || substr(md5(clock_timestamp()::text || random()::text), 1, 10));
      delete from public.fb_form_cols where form_id = fid and field_id = fieldid;
      had := false;
    end if;
    if not had or m.label is distinct from (fld.v->>'label') then
      nm := want; n := 1;
      while nm in ('rec_id','created_at','updated_at')
         or exists (select 1 from public.fb_form_cols where form_id = fid and col_name = nm and field_id <> fieldid) loop
        n := n + 1; nm := want || '_' || n;
      end loop;
      if not had then
        insert into public.fb_form_cols(form_id, field_id, col_name, label, col_type, ord) values (fid, fieldid, nm, fld.v->>'label', ct, fld.o);
        execute format('alter table public.%I add column %I %s', tbl, nm, ct);
      else
        if nm <> m.col_name then execute format('alter table public.%I rename column %I to %I', tbl, m.col_name, nm); end if;
        update public.fb_form_cols set col_name = nm, label = fld.v->>'label', ord = fld.o where form_id = fid and field_id = fieldid;
      end if;
    else
      update public.fb_form_cols set ord = fld.o where form_id = fid and field_id = fieldid and ord <> fld.o;
    end if;
  end loop;
  perform public.fb_sync_indexes(fid, f);
  for ri in select id from public.fb_items where coll = 'records' and not deleted and split_part(id, '/', 1) = fid loop
    perform public.fb_mat_record(ri.id);
  end loop;
end $$;

-- حذف جدول فرم و نگاشت ستون‌هایش (وقتی فرم در برنامه حذف می‌شود)
create or replace function public.fb_drop_form(fid text) returns void language plpgsql
set search_path = public as $$
begin
  execute format('drop table if exists public.%I', public.fb_tbl(fid));
  delete from public.fb_form_cols where form_id in (fid, '@ix/' || fid);
end $$;

-- تریگر: هر تغییر فرم/رکورد در fb_items ⇒ به‌روزرسانی جدول فرم (خطا هرگز همگام‌سازی اصلی را خراب نمی‌کند)
create or replace function public.fb_items_tables() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  begin
    if new.coll = 'forms' then
      if new.deleted then perform public.fb_drop_form(new.id); else perform public.fb_sync_form(new.id); end if;
    elsif new.coll = 'records' then
      perform public.fb_mat_record(new.id);
    end if;
  exception when others then
    raise warning 'fb_items_tables(%/%): %', new.coll, new.id, sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists fb_items_tables on public.fb_items;
create trigger fb_items_tables after insert or update on public.fb_items
  for each row execute function public.fb_items_tables();

-- این توابع از طریق API در دسترس نباشند
revoke all on function public.fb_tbl(text), public.fb_colname(text), public.fb_coltype(text), public.fb_expr(text,text),
  public.fb_coltype_f(jsonb), public.fb_latin(text), public.fb_num(text,int,int,numeric), public.fb_jdays(int,int,int), public.fb_ts(text), public.fb_time(text), public.fb_sync_indexes(text,jsonb),
  public.fb_mat_record(text), public.fb_sync_form(text), public.fb_drop_form(text), public.fb_items_tables() from public, anon, authenticated;

-- ساخت جدول برای فرم‌های موجود (یک‌بار)
do $$ declare r record; begin
  for r in select id from public.fb_items where coll = 'forms' and not deleted loop
    begin perform public.fb_sync_form(r.id);
    exception when others then raise warning 'backfill %: %', r.id, sqlerrm; end;
  end loop;
end $$;

-- پاک‌سازی یک‌بار: جدول فرم‌هایی که پیش‌تر حذف شده‌اند
do $$ declare r record; begin
  for r in select id from public.fb_items where coll = 'forms' and deleted loop
    begin perform public.fb_drop_form(r.id);
    exception when others then raise warning 'drop %: %', r.id, sqlerrm; end;
  end loop;
end $$;
