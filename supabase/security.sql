-- امنیت سمت سرور (از نسخهٔ 0.81.0) — پس از schema.sql یک‌بار در SQL Editor اجرا کنید.
-- به‌جای «هر کاربر واردشده هر کاری می‌تواند بکند»، نوشتن هر دسته به نقش حساب Supabase بستگی دارد:
--   records، cases                    ← هر حساب واردشده
--   forms، domains                     ← نقشی با دسترسی طراحی فرم (perms: forms یا ops.design.forms)
--   reports                            ← دسترسی گزارش یا فرم
--   processes                          ← دسترسی طراحی فرایند (perms: process یا ops.design.process)
--   roles، users، ucred، gauth، …     ← مدیر (perms: users یا settings)
-- خواندن همه‌چیز برای حساب‌های واردشده آزاد است، جز ucred (هش گذرواژهٔ کاربران) که فقط مدیر می‌خواند.
-- نقش حساب از app_metadata می‌آید (فقط سرور/داشبورد می‌نویسد):
--   fb_role:'admin'  یا  fb_admin:true   ← مدیر کامل
--   fb_roles:['نام نقش', …]           ← دسترسی‌ها از تعریف همان نقش‌ها در fb_items (coll='roles')
-- نمونه برای مدیر کردن یک حساب:
--   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"fb_role":"admin"}' where email = 'you@example.com';

create or replace function public.fb_claims_admin() returns boolean language sql stable as $$
  select coalesce(auth.jwt()->'app_metadata'->>'fb_role','') = 'admin'
      or coalesce(auth.jwt()->'app_metadata'->>'fb_admin','') = 'true'
$$;

create or replace function public.fb_perm(p text) returns boolean language sql stable security definer
set search_path = public as $$
  select public.fb_claims_admin() or exists (
    select 1 from public.fb_items r
    where r.coll = 'roles' and not r.deleted
      and r.data->>'name' in (select jsonb_array_elements_text(
            case when jsonb_typeof(auth.jwt()->'app_metadata'->'fb_roles') = 'array' then auth.jwt()->'app_metadata'->'fb_roles' else '[]'::jsonb end))
      and (   coalesce(r.data->'perms','[]'::jsonb) ? p
           or coalesce(r.data->'perms','[]'::jsonb) ? 'settings'
           or coalesce(r.data->'ops'->'design'->>p,'') = 'true'))
$$;

create or replace function public.fb_can_write(c text) returns boolean language sql stable as $$
  select case
    when c in ('records','cases') then true
    when c in ('forms','domains') then public.fb_perm('forms')
    when c = 'reports' then public.fb_perm('reports') or public.fb_perm('forms')
    when c = 'processes' then public.fb_perm('process')
    else public.fb_perm('users')
  end
$$;

revoke all on function public.fb_perm(text) from public, anon;
grant execute on function public.fb_claims_admin(), public.fb_perm(text), public.fb_can_write(text) to authenticated;

drop policy if exists fb_all_authenticated on public.fb_items;
drop policy if exists fb_read on public.fb_items;
drop policy if exists fb_insert on public.fb_items;
drop policy if exists fb_update on public.fb_items;
drop policy if exists fb_delete on public.fb_items;
create policy fb_read   on public.fb_items for select to authenticated using (coll <> 'ucred' or public.fb_perm('users'));
create policy fb_insert on public.fb_items for insert to authenticated with check (public.fb_can_write(coll));
create policy fb_update on public.fb_items for update to authenticated using (public.fb_can_write(coll)) with check (public.fb_can_write(coll));
create policy fb_delete on public.fb_items for delete to authenticated using (public.fb_can_write(coll));

-- هش گذرواژه‌ها از ردیف کاربران جدا می‌شوند: برنامه از 0.81.0 آن‌ها را در coll='ucred' می‌فرستد و ردیف کاربر را بدون هش ارسال می‌کند.
-- اینجا فقط هش‌های موجود یک‌بار به ucred کپی می‌شوند؛ پاک شدن هش از ردیف کاربران با اولین همگام‌سازی نسخهٔ جدید انجام می‌شود.
insert into public.fb_items (coll, id, data, deleted)
select 'ucred', id, jsonb_strip_nulls(jsonb_build_object('hash', data->'hash', 'salt', data->'salt', 'kdf', data->'kdf')), false
from public.fb_items where coll = 'users' and not deleted and data ? 'hash'
on conflict (coll, id) do nothing;

-- ثبت‌نام نقش‌محور پیش از ورود (از 1.70.0؛ چندنقشی از 1.74.0): کاربر تازه فقط در نقش‌هایی که مدیر «مجاز به ثبت‌نام» کرده ساخته می‌شود.
-- SECURITY DEFINER تا بتواند RLS را دور بزند و برای کاربر هنوز-وارد-نشده (anon) هم کار کند؛ ولی فقط همین کارِ محدود را می‌کند:
--   • هر نقش باید در fb_items (coll='roles') باشد و data->>'signup' یکی از 'active' یا 'pending' باشد، وگرنه رد.
--   • نام کاربری نباید تکراری باشد؛ هش/نمک گذرواژه الزامی است.
--   • کاربر فقط در همان نقش‌ها ساخته می‌شود؛ active تنها اگر همهٔ نقش‌ها 'active' باشند، وگرنه pending (active=false). selfReg=true.
-- توصیهٔ امنیتی: برای نقش‌هایی که عمومی‌اند، نوع «مجاز و غیرفعال» (pending) را به‌کار ببرید تا مدیر پیش از ورود تأیید کند.
-- نوع‌مستقل: ستون deleted می‌تواند boolean یا عددی باشد (deleted::int)، data می‌تواند jsonb یا TEXT باشد (data::jsonb)،
-- updated_at صریح داده و نوعش (timestamp/varchar) تشخیص داده می‌شود، و grant به public تا به نقش anon سوپابیس وابسته نباشد.
create or replace function public.fb_signup_multi(p_roles jsonb, p_user jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_active boolean := true; v_id text; v_uname text; v_obj jsonb; v_dt text; v_ut text; v_cast text; v_ucast text; v_upd text; v_rolename text; r_data jsonb; v_sig text; v_names jsonb := '[]'::jsonb;
begin
  if p_roles is null or jsonb_array_length(p_roles) = 0 then raise exception 'role_required'; end if;
  for v_rolename in select jsonb_array_elements_text(p_roles) loop
    select (data::jsonb) into r_data from public.fb_items where coll='roles' and (deleted)::int = 0 and (data::jsonb)->>'name' = v_rolename limit 1;
    if r_data is null then raise exception 'role_not_found'; end if;
    v_sig := coalesce(r_data->>'signup','');
    if v_sig not in ('active','pending') then raise exception 'signup_not_allowed'; end if;
    if v_sig <> 'active' then v_active := false; end if;
    v_names := v_names || to_jsonb(v_rolename);
  end loop;
  v_uname := lower(trim(coalesce(p_user->>'username','')));
  if v_uname = '' then raise exception 'username_required'; end if;
  if coalesce(p_user->>'hash','')='' or coalesce(p_user->>'salt','')='' then raise exception 'credential_required'; end if;
  if exists (select 1 from public.fb_items where coll='users' and (deleted)::int = 0 and lower((data::jsonb)->>'username') = v_uname) then
    raise exception 'username_taken'; end if;
  v_id := coalesce(nullif(p_user->>'id',''), gen_random_uuid()::text);
  v_obj := jsonb_build_object(
      'id', v_id, 'name', coalesce(nullif(p_user->>'name',''), p_user->>'username'),
      'username', p_user->>'username', 'phone', coalesce(p_user->>'phone',''),
      'roles', v_names, 'active', v_active, 'selfReg', true,
      'regAt', to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'hash', p_user->>'hash', 'salt', p_user->>'salt')
    || case when coalesce(p_user->>'kdf','')<>'' then jsonb_build_object('kdf', p_user->>'kdf') else '{}'::jsonb end
    || case when not v_active then jsonb_build_object('pending', true) else '{}'::jsonb end;
  v_upd := to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  select data_type into v_dt from information_schema.columns where table_schema='public' and table_name='fb_items' and column_name='data';
  select data_type into v_ut from information_schema.columns where table_schema='public' and table_name='fb_items' and column_name='updated_at';
  v_cast := case when v_dt = 'jsonb' then '::jsonb' else '' end;
  v_ucast := case when v_ut like 'timestamp%' then '::timestamptz' else '' end;
  execute format('insert into public.fb_items(coll, id, data, updated_at) values ($1,$2,$3%s,$4%s)', v_cast, v_ucast)
    using 'users', v_id, v_obj::text, v_upd;
  return jsonb_build_object('id', v_id, 'active', v_active);
end $$;
grant execute on function public.fb_signup_multi(jsonb, jsonb) to public;
-- پوشش سازگاری تک‌نقشی:
create or replace function public.fb_signup(p_role text, p_user jsonb)
returns jsonb language sql security definer set search_path = public as $$
  select public.fb_signup_multi(jsonb_build_array(p_role), p_user);
$$;
grant execute on function public.fb_signup(text, jsonb) to public;
