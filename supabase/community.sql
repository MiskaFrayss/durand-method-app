-- Community tab (Dec 31, 2026). Applied to durand-test; apply to live before launch.
-- Every signed-in player sees the others as "First L." with streak stats and test results for rankings.
-- Only these fields leave the table; players can hide themselves (data.privacy.community = false).
create or replace function public.community()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'name', trim(coalesce(nullif(a.first_name, ''), nullif(a.data->'contact'->>'firstName', ''), 'Player') || ' ' ||
                 coalesce(upper(left(coalesce(nullif(a.last_name, ''), nullif(a.data->'contact'->>'lastName', '')), 1)), '')),
    'me', coalesce(a.user_id = auth.uid() or a.parent_id = auth.uid(), false),
    'avatar', (a.data->'avatar') - 'orig' - 'crop',
    'age', nullif(a.data->'profile'->>'age', ''),
    'gender', a.data->'profile'->>'gender',
    'bio', a.data->'growth'->'biologicalAge',
    'stats', a.data->'stats',
    'results', case when a.data->'baseline'->>'status' in ('submitted', 'approved') then a.data->'baseline'->'results' end,
    'skipped', case when a.data->'baseline'->>'status' in ('submitted', 'approved') then a.data->'baseline'->'skipped' end
  ) order by a.first_name), '[]'::jsonb)
  from athletes a
  where auth.uid() is not null
    and coalesce(a.status, 'active') <> 'cancelled'
    and (a.user_id is not null or a.is_test)
    and coalesce((a.data->'privacy'->>'community')::boolean, true)
$$;
revoke all on function public.community() from public, anon;
grant execute on function public.community() to authenticated;
