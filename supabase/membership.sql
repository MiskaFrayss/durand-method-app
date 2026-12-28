-- Memberships: buy a program, upgrade, downgrade, pause, cancel (Dec 28, 2026).
-- Rules (player-scenario-rules): upgrade right away (prorated once Stripe is on); downgrade from the next billing cycle;
-- pause up to 2 months, at most twice in 12 months, billing restarts after; cancel always offers a pause first,
-- access runs to the end of the paid month, profile and test results are kept.
-- Players can't write plan/status/membership themselves (guard trigger): every change goes through membership_action().
-- Until Stripe is connected, players can only change their membership when settings.checkout_mode = 'test'
-- (set in the TEST database only). Staff can always use it.

alter table public.athletes add column if not exists membership jsonb not null default '{}'::jsonb;

create or replace function public.guard_athlete_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() and coalesce(current_setting('dm.membership', true), '') <> 'on' then
    new.plan := old.plan;
    new.status := old.status;
    new.membership := old.membership;
    new.user_id := old.user_id;
    new.parent_id := old.parent_id;
    new.is_test := old.is_test;
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.plan_rank(p text) returns int language sql immutable as $$
  select case p when 'baseline' then 0 when 'rally' then 1 when 'match_play' then 2 when 'tour' then 3 else -1 end $$;

-- Applies what is due (end of pause, downgrade or cancellation at renewal, monthly renewal). Returns the athlete row.
create or replace function public.membership_due(a public.athletes) returns public.athletes
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(a.membership, '{}'::jsonb); now_ts timestamptz := now(); renews timestamptz;
begin
  if a.status = 'paused' and (m->>'pausedUntil') is not null and (m->>'pausedUntil')::timestamptz <= now_ts then
    a.status := 'active';
    m := m - 'pausedUntil' || jsonb_build_object('renewsOn', now_ts + interval '1 month');
    m := jsonb_set(m, '{history}', coalesce(m->'history', '[]'::jsonb) || jsonb_build_object('at', now_ts, 'action', 'resumed', 'note', 'Pause ended, billing restarts'));
  end if;
  renews := (m->>'renewsOn')::timestamptz;
  while a.status = 'active' and renews is not null and renews <= now_ts loop
    if (m->>'cancelAt') is not null then
      m := jsonb_set(m - 'cancelAt' - 'renewsOn' - 'pendingPlan', '{history}', coalesce(m->'history', '[]'::jsonb) || jsonb_build_object('at', renews, 'action', 'cancelled', 'from', a.plan));
      a.plan := 'baseline'; a.status := 'cancelled'; renews := null;
    else
      if (m->>'pendingPlan') is not null then
        m := jsonb_set(m, '{history}', coalesce(m->'history', '[]'::jsonb) || jsonb_build_object('at', renews, 'action', 'downgraded', 'from', a.plan, 'to', m->>'pendingPlan'));
        a.plan := m->>'pendingPlan'; m := m - 'pendingPlan';
      end if;
      renews := renews + interval '1 month';
      m := m || jsonb_build_object('renewsOn', renews);
    end if;
  end loop;
  a.membership := m;
  return a;
end $$;

create or replace function public.membership_action(p_athlete uuid, p_action text, p_plan text default null, p_months int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.athletes; m jsonb; now_ts timestamptz := now(); staff boolean := public.is_staff();
  pauses int; spots int; taken int; h jsonb;
begin
  select * into a from public.athletes where id = p_athlete for update;
  if not found then raise exception 'No player file'; end if;
  if not staff and auth.uid() is distinct from a.user_id and auth.uid() is distinct from a.parent_id then
    raise exception 'Not your membership';
  end if;
  if not staff and coalesce((select value #>> '{}' from public.settings where key = 'checkout_mode'), '') <> 'test' then
    raise exception 'Payments are not open yet';
  end if;

  a := public.membership_due(a);
  m := coalesce(a.membership, '{}'::jsonb);
  h := jsonb_build_object('at', now_ts, 'action', p_action, 'from', a.plan, 'by', case when staff then 'staff' else 'player' end);

  if p_action = 'refresh' then
    null;
  elsif p_action in ('buy', 'upgrade') then
    if public.plan_rank(p_plan) < 1 then raise exception 'Pick a program'; end if;
    if p_action = 'upgrade' and a.status = 'active' and public.plan_rank(p_plan) <= public.plan_rank(a.plan) then raise exception 'That is not an upgrade'; end if;
    if p_plan = 'tour' and a.plan <> 'tour' then
      spots := coalesce((select (value #>> '{}')::int from public.settings where key = 'tour_spots'), 0);
      select count(*) into taken from public.athletes where plan = 'tour' and status in ('active', 'paused') and id <> a.id;
      if taken >= spots then raise exception 'Tour is full: join the waitlist'; end if;
    end if;
    if a.status <> 'active' or a.plan = 'baseline' or (m->>'renewsOn') is null then
      m := m || jsonb_build_object('startedAt', now_ts, 'renewsOn', now_ts + interval '1 month');
    end if;
    a.plan := p_plan; a.status := 'active';
    m := m - 'pendingPlan' - 'cancelAt' - 'pausedUntil';
    h := h || jsonb_build_object('to', p_plan, 'note', case when p_action = 'upgrade' then 'Starts now (prorated once payments are on)' else 'Test purchase, no payment' end);
  elsif p_action = 'downgrade' then
    if public.plan_rank(p_plan) < 1 or public.plan_rank(p_plan) >= public.plan_rank(a.plan) then raise exception 'That is not a downgrade'; end if;
    m := m || jsonb_build_object('pendingPlan', p_plan) - 'cancelAt';
    h := h || jsonb_build_object('to', p_plan, 'note', 'From the next billing date');
  elsif p_action = 'undo_downgrade' then
    m := m - 'pendingPlan';
  elsif p_action = 'pause' then
    if a.status <> 'active' or a.plan = 'baseline' then raise exception 'Only an active program can be paused'; end if;
    if coalesce(p_months, 0) not between 1 and 2 then raise exception 'A pause is 1 or 2 months'; end if;
    select count(*) into pauses from jsonb_array_elements(coalesce(m->'history', '[]'::jsonb)) e
      where e->>'action' = 'pause' and (e->>'at')::timestamptz > now_ts - interval '12 months';
    if pauses >= 2 and not staff then raise exception 'You can pause twice a year: you have used both pauses'; end if;
    a.status := 'paused';
    m := m || jsonb_build_object('pausedUntil', now_ts + make_interval(months => p_months)) - 'cancelAt';
    h := h || jsonb_build_object('note', p_months || ' month' || case when p_months > 1 then 's' else '' end || ', billing restarts after');
  elsif p_action = 'resume' then
    if a.status <> 'paused' then raise exception 'Not paused'; end if;
    a.status := 'active';
    m := m - 'pausedUntil' || jsonb_build_object('renewsOn', now_ts + interval '1 month');
  elsif p_action = 'cancel' then
    if a.plan = 'baseline' then raise exception 'No program to cancel'; end if;
    if a.status = 'paused' then
      m := m - 'pausedUntil' - 'pendingPlan' - 'renewsOn';
      a.plan := 'baseline'; a.status := 'cancelled';
    else
      m := m || jsonb_build_object('cancelAt', m->>'renewsOn') - 'pendingPlan';
    end if;
    h := h || jsonb_build_object('note', 'Access until the end of the paid month');
  elsif p_action = 'undo_cancel' then
    m := m - 'cancelAt';
  else
    raise exception 'Unknown action';
  end if;

  if p_action <> 'refresh' then
    m := jsonb_set(m, '{history}', coalesce(m->'history', '[]'::jsonb) || h);
  end if;
  perform set_config('dm.membership', 'on', true);
  update public.athletes set plan = a.plan, status = a.status, membership = m where id = a.id;
  perform set_config('dm.membership', '', true);
  return jsonb_build_object('plan', a.plan, 'status', a.status, 'membership', m);
end $$;

revoke all on function public.membership_action(uuid, text, text, int) from public, anon;
grant execute on function public.membership_action(uuid, text, text, int) to authenticated;
revoke all on function public.membership_due(public.athletes) from public, anon, authenticated;

-- TEST database only: lets players try buying/changing a program with no payment.
-- insert into public.settings (key, value) values ('checkout_mode', '"test"') on conflict (key) do update set value = excluded.value;
