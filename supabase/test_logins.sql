-- Test logins (TEST environment only).
-- Each test player gets a short login and a password the admin can read in the coach view,
-- so Phil can sign in as any test player from one phone. Real players never get a row here:
-- their passwords stay private and are reset by email.
-- A login without "@" is signed in as <login>@durand.test (see src/app/login/page.tsx).

create table if not exists public.test_logins (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  login      text unique not null,
  password   text not null,
  created_at timestamptz not null default now()
);
alter table public.test_logins enable row level security;
drop policy if exists test_logins_admin_read on public.test_logins;
create policy test_logins_admin_read on public.test_logins for select using (public.my_role() = 'admin');
revoke all on public.test_logins from anon;
grant select on public.test_logins to authenticated;

-- Make (or return) the login for one TEST player. Creates the sign-in account if the player has none.
create or replace function public.admin_test_login(p_athlete uuid, p_new_password boolean default false)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  a public.athletes%rowtype;
  t public.test_logins%rowtype;
  v_login text; v_pw text; v_email text; v_uid uuid; v_base text;
  v_words text[] := array['ace','lob','net','spin','smash','slice','court','rally','drop','serve','volley','match'];
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Only the admin can do this'; end if;
  select * into a from public.athletes where id = p_athlete;
  if not found then raise exception 'Player not found'; end if;
  if not a.is_test then raise exception 'Logins can only be shown for test players'; end if;

  select * into t from public.test_logins where athlete_id = p_athlete;
  v_pw := v_words[1 + floor(random() * array_length(v_words, 1))::int] || (100 + floor(random() * 900))::int;

  if found then
    if not p_new_password then return json_build_object('login', t.login, 'password', t.password); end if;
    update auth.users set encrypted_password = crypt(v_pw, gen_salt('bf')), updated_at = now() where id = a.user_id;
    update public.test_logins set password = v_pw where athlete_id = p_athlete;
    return json_build_object('login', t.login, 'password', v_pw);
  end if;

  v_base := lower(regexp_replace(translate(coalesce(nullif(a.first_name, ''), 'player'),
    'áàâäãéèêëíìîïóòôöõúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-zA-Z]', '', 'g'));
  if v_base = '' then v_base := 'player'; end if;
  v_base := left(v_base, 12);
  loop
    v_login := v_base || (10 + floor(random() * 90))::int;
    exit when not exists (select 1 from public.test_logins where login = v_login)
          and not exists (select 1 from auth.users where lower(email) = v_login || '@durand.test');
  end loop;
  v_email := v_login || '@durand.test';

  if a.user_id is null then
    -- Point the player file at the new login email so the sign-up trigger links it instead of making a new file.
    update public.athletes set email = v_email where id = p_athlete;
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      crypt(v_pw, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', trim(a.first_name || ' ' || a.last_name)), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
    update public.athletes set user_id = v_uid where id = p_athlete and user_id is null;
  else
    update auth.users set encrypted_password = crypt(v_pw, gen_salt('bf')), updated_at = now() where id = a.user_id;
    select email into v_email from auth.users where id = a.user_id;
    v_login := v_email;
  end if;

  insert into public.test_logins (athlete_id, login, password) values (p_athlete, v_login, v_pw);
  return json_build_object('login', v_login, 'password', v_pw);
end $$;

-- New test player from the coach view: empty file (the app walks them through set-up), plus a login.
create or replace function public.admin_new_test_player(p_first text, p_last text, p_plan text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid; v_out json;
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Only the admin can do this'; end if;
  if p_plan not in ('baseline','rally','match_play','tour') then raise exception 'Unknown plan'; end if;
  insert into public.athletes (first_name, last_name, plan, is_test, data)
  values (trim(p_first), trim(coalesce(p_last, '')), p_plan, true,
    jsonb_build_object('contact', jsonb_build_object('firstName', trim(p_first), 'lastName', trim(coalesce(p_last, '')))))
  returning id into v_id;
  v_out := public.admin_test_login(v_id);
  return json_build_object('id', v_id, 'login', v_out->>'login', 'password', v_out->>'password');
end $$;

revoke all on function public.admin_test_login(uuid, boolean) from public, anon;
revoke all on function public.admin_new_test_player(text, text, text) from public, anon;
grant execute on function public.admin_test_login(uuid, boolean) to authenticated;
grant execute on function public.admin_new_test_player(text, text, text) to authenticated;
