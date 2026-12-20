-- Admin password help (both environments).
-- Passwords are never shown for real players. The admin can:
--   1. send a reset email (done in the app with supabase.auth.resetPasswordForEmail), or
--   2. set a temporary password; the player must choose a new one at their next sign-in.
-- Test players (athletes.is_test) keep a visible password in public.test_logins (TEST environment only).

alter table public.profiles add column if not exists must_change_pw boolean not null default false;

create or replace function public.admin_temp_password(p_athlete uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare a public.athletes%rowtype;
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Only the admin can do this'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Use at least 8 characters'; end if;
  select * into a from public.athletes where id = p_athlete;
  if not found or a.user_id is null then raise exception 'This player has no login yet'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = a.user_id;
  -- real players must choose their own password at next sign-in; test players keep the visible one
  update public.profiles set must_change_pw = not a.is_test where id = a.user_id;
  if a.is_test then update public.test_logins set password = p_password where athlete_id = p_athlete; end if;
end $$;

revoke all on function public.admin_temp_password(uuid, text) from public, anon;
grant execute on function public.admin_temp_password(uuid, text) to authenticated;
