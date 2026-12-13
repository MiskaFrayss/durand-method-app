-- =====================================================================
-- Durand Method: database setup
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run again: it drops and recreates the app's tables.
--
-- BEFORE YOU RUN IT: change the three emails in the "EDIT ME" block
-- at the bottom (your email, Sébastien's email, and the Gmail you use
-- for test accounts).
-- =====================================================================

-- ---------- Clean slate (test environment only) ----------
drop table if exists public.notes cascade;
drop table if exists public.athletes cascade;
drop table if exists public.leads cascade;
drop table if exists public.tips cascade;
drop table if exists public.settings cascade;
drop table if exists public.staff cascade;
drop table if exists public.profiles cascade;

-- ---------- Tables ----------

-- Who may log in as staff. Anyone signing up with one of these emails
-- gets that role automatically.
create table public.staff (
  email text primary key,
  role  text not null check (role in ('admin','coach'))
);

-- One row per login.
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text,
  role       text not null default 'player' check (role in ('admin','coach','player','parent')),
  created_at timestamptz not null default now()
);

-- One row per player. "data" holds the whole athlete file
-- (questionnaire, onboarding, tests, sessions, check-ins…), same shape
-- as the V1 app so nothing is lost moving over.
create table public.athletes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid unique references auth.users(id) on delete set null,
  parent_id    uuid references auth.users(id) on delete set null,
  email        text,
  parent_email text,
  first_name   text not null default '',
  last_name    text not null default '',
  plan         text not null default 'baseline' check (plan in ('baseline','rally','match_play','tour')),
  status       text not null default 'active' check (status in ('active','paused','cancelled','waitlist')),
  is_test      boolean not null default false,
  data         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index athletes_email_idx on public.athletes (lower(email));

-- Private coach notes on a player (players never see these).
create table public.notes (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes(id) on delete cascade,
  author_id   uuid references auth.users(id) on delete set null,
  author_name text,
  body        text not null,
  created_at  timestamptz not null default now()
);

-- People who did the questionnaire but haven't bought yet.
create table public.leads (
  id             uuid primary key default gen_random_uuid(),
  name           text,
  email          text,
  phone          text,
  recommended    text,
  answers        jsonb not null default '{}'::jsonb,
  status         text not null default 'new' check (status in ('new','contacted','converted','lost')),
  contacted_at   timestamptz,
  follow_ups     int not null default 0,
  is_test        boolean not null default false,
  created_at     timestamptz not null default now()
);

-- Tips from Sébastien (Match Play and Tour players see them).
create table public.tips (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text not null,
  author_id  uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Business settings (prices, Tour spots…).
create table public.settings (
  key   text primary key,
  value jsonb not null
);

-- ---------- Helpers ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('admin','coach'), false)
$$;

-- New login → profile (+ link to an existing player file with the same email).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text;
begin
  select role into v_role from public.staff where lower(email) = lower(new.email);
  if v_role is null then
    if exists (select 1 from public.athletes where lower(parent_email) = lower(new.email)) then
      v_role := 'parent';
    else
      v_role := 'player';
    end if;
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), v_role)
  on conflict (id) do nothing;

  if v_role = 'player' then
    update public.athletes set user_id = new.id
     where lower(email) = lower(new.email) and user_id is null;
    if not found then
      insert into public.athletes (user_id, email, first_name)
      values (new.id, new.email, split_part(coalesce(new.raw_user_meta_data->>'full_name',''), ' ', 1));
    end if;
  elsif v_role = 'parent' then
    update public.athletes set parent_id = new.id
     where lower(parent_email) = lower(new.email) and parent_id is null;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Players can save their own file but can't change their plan, status or links.
create or replace function public.guard_athlete_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then
    new.plan := old.plan;
    new.status := old.status;
    new.user_id := old.user_id;
    new.parent_id := old.parent_id;
    new.is_test := old.is_test;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger athletes_guard
  before update on public.athletes
  for each row execute function public.guard_athlete_update();

-- Only admins can change someone's role.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_role(), '') <> 'admin' then
    new.role := old.role;
  end if;
  return new;
end $$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------- Access rules (Row Level Security) ----------
alter table public.staff    enable row level security;
alter table public.profiles enable row level security;
alter table public.athletes enable row level security;
alter table public.notes    enable row level security;
alter table public.leads    enable row level security;
alter table public.tips     enable row level security;
alter table public.settings enable row level security;

-- staff list: staff can read, admin can change
create policy staff_read  on public.staff for select using (public.is_staff());
create policy staff_write on public.staff for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- profiles: you see yourself; staff see everyone; admin edits
create policy profiles_self   on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.my_role() = 'admin');

-- athletes: a player sees their own file, a parent their child's, staff all
create policy athletes_read on public.athletes for select
  using (user_id = auth.uid() or parent_id = auth.uid() or public.is_staff());
create policy athletes_update on public.athletes for update
  using (user_id = auth.uid() or parent_id = auth.uid() or public.is_staff());
create policy athletes_insert on public.athletes for insert with check (public.is_staff());
create policy athletes_delete on public.athletes for delete using (public.my_role() = 'admin');

-- notes: staff only
create policy notes_staff on public.notes for all using (public.is_staff()) with check (public.is_staff());

-- leads: anyone can submit the questionnaire; staff manage
create policy leads_insert on public.leads for insert with check (true);
create policy leads_staff  on public.leads for all using (public.is_staff()) with check (public.is_staff());

-- tips: logged-in users read, staff write
create policy tips_read  on public.tips for select using (auth.uid() is not null);
create policy tips_write on public.tips for all using (public.is_staff()) with check (public.is_staff());

-- settings: logged-in users read, admin writes
create policy settings_read  on public.settings for select using (auth.uid() is not null);
create policy settings_write on public.settings for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- ---------- Table permissions ----------
-- Newer Supabase projects don't grant these automatically. The access
-- rules above still decide which rows each person can see or change.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant insert on public.leads to anon;
-- Helper functions: only what the access rules need, nothing callable by strangers.
revoke execute on function public.handle_new_user(), public.guard_athlete_update(), public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.my_role(), public.is_staff() from public, anon;
grant execute on function public.my_role(), public.is_staff() to authenticated;

-- ---------- Default settings ----------
insert into public.settings (key, value) values
  ('prices', '{"baseline":0,"rally":0,"match_play":0,"tour":0}'),
  ('tour_spots', '10')
on conflict (key) do nothing;

-- =====================================================================
-- EDIT ME, then run. Test players and leads are created from your
-- test Gmail using "+" addresses (you+tour@gmail.com etc.), so every
-- login email lands in your own inbox.
-- =====================================================================
do $$
declare
  v_admin_email text := 'phil@example.com';        -- ← your email (admin)
  v_coach_email text := 'sebastien@example.com';   -- ← Sébastien's email (coach)
  v_test_gmail  text := 'yourname@gmail.com';      -- ← Gmail for test accounts

  v_local  text := split_part(v_test_gmail, '@', 1);
  v_domain text := split_part(v_test_gmail, '@', 2);
  d0 date := current_date;
  fmt text := 'YYYY-MM-DD';
begin
  insert into public.staff (email, role) values
    (lower(v_admin_email), 'admin'),
    (lower(v_coach_email), 'coach')
  on conflict (email) do update set role = excluded.role;

  -- Also let the test "coach" login in: you+coach@gmail.com
  insert into public.staff (email, role)
  values (lower(v_local || '+coach@' || v_domain), 'coach')
  on conflict (email) do nothing;

  -- 1. Tour, adult man, reported pain yesterday → needs attention (12 h)
  insert into public.athletes (email, first_name, last_name, plan, is_test, data) values (
    v_local || '+tour@' || v_domain, 'Marc', 'Tester', 'tour', true,
    jsonb_build_object(
      'schema', 2,
      'contact', jsonb_build_object('firstName','Marc','lastName','Tester','email', v_local || '+tour@' || v_domain),
      'profile', jsonb_build_object('age', 34, 'gender','Male', 'level','UTR 9 / 4.5', 'hand','Right-handed'),
      'onboarding', jsonb_build_object('done', true, 'completedAt', to_char(d0 - 40, fmt),
         'surfaces', jsonb_build_object('Hard', 70, 'Clay', 30),
         'tournaments', jsonb_build_array(jsonb_build_object('name','Reno Open','date', to_char(d0 + 12, fmt),'surface','Hard','priority','A'))),
      'baseline', jsonb_build_object('status','approved','submittedAt', to_char(d0 - 35, fmt), 'approvedAt', to_char(d0 - 34, fmt),
         'coachNote','Great power, work on ankle mobility.',
         'results', jsonb_build_object('dorsi', jsonb_build_object('R',9,'L',7), 'ankflex', jsonb_build_object('x',1), 'balopen', jsonb_build_object('R',75,'L',40),
           'jump1', jsonb_build_object('x',232), 'jump3', jsonb_build_object('x',690), 'shuttle', jsonb_build_object('x',8.4),
           'plank', jsonb_build_object('x',95), 'tread_speed', jsonb_build_object('x',15))),
      'sessions', jsonb_build_object(
         to_char(d0 - 2, fmt), jsonb_build_object('done',true,'type','Strength','rpe',70),
         to_char(d0 - 4, fmt), jsonb_build_object('done',true,'type','Speed','rpe',55)),
      'checkins', jsonb_build_object(
         to_char(d0 - 1, fmt), jsonb_build_object('sleepQ',60,'fatigue',55,'mood',2,'sore',40,'pain',true,'painAreas', jsonb_build_array('Shoulders'),'painLv',55,'note','Sharp pain serving since yesterday'),
         to_char(d0 - 2, fmt), jsonb_build_object('sleepQ',75,'fatigue',30,'mood',1,'sore',20,'pain',false)),
      'videos', jsonb_build_array(jsonb_build_object('at', to_char(d0 - 1, fmt), 'title','Match play vs lefty', 'note', null))
    ));

  -- 2. Junior girl, Match Play, growth spurt, Baseline sent and waiting for approval (48 h)
  insert into public.athletes (email, parent_email, first_name, last_name, plan, is_test, data) values (
    v_local || '+junior@' || v_domain, v_local || '+parent@' || v_domain, 'Léa', 'Tester', 'match_play', true,
    jsonb_build_object(
      'schema', 2,
      'contact', jsonb_build_object('firstName','Léa','lastName','Tester','email', v_local || '+junior@' || v_domain),
      'profile', jsonb_build_object('age', 13, 'gender','Female', 'level','Regional junior'),
      'growth', jsonb_build_object('stage','During the growth spurt','heightTracking', jsonb_build_object('active', true, 'nextMeasureDue', to_char(d0 + 5, fmt))),
      'onboarding', jsonb_build_object('done', true, 'completedAt', to_char(d0 - 6, fmt), 'surfaces', jsonb_build_object('Clay', 80, 'Hard', 20)),
      'baseline', jsonb_build_object('status','submitted','submittedAt', (now() - interval '30 hours')::text,
         'results', jsonb_build_object('dorsi', jsonb_build_object('R',12,'L',12), 'ankflex', jsonb_build_object('x',2), 'balopen', jsonb_build_object('R',90,'L',85),
           'jump1', jsonb_build_object('x',158), 'shuttle', jsonb_build_object('x',10.1), 'star', jsonb_build_object('x',19.5)))
    ));

  -- 3. Rally, adult woman, no session for 9 days → re-engagement
  insert into public.athletes (email, first_name, last_name, plan, is_test, data) values (
    v_local || '+rally@' || v_domain, 'Sofia', 'Tester', 'rally', true,
    jsonb_build_object(
      'schema', 2,
      'contact', jsonb_build_object('firstName','Sofia','lastName','Tester','email', v_local || '+rally@' || v_domain),
      'profile', jsonb_build_object('age', 46, 'gender','Female', 'level','USTA 4.0'),
      'onboarding', jsonb_build_object('done', true, 'completedAt', to_char(d0 - 30, fmt), 'surfaces', jsonb_build_object('Hard', 100)),
      'baseline', jsonb_build_object('status','approved','submittedAt', to_char(d0 - 26, fmt),
         'results', jsonb_build_object('balopen', jsonb_build_object('R',35,'L',28), 'plank', jsonb_build_object('x',70))),
      'sessions', jsonb_build_object(to_char(d0 - 9, fmt), jsonb_build_object('done',true,'type','Mobility','rpe',40))
    ));

  -- 4. Baseline only, signed up 4 days ago, onboarding not finished
  insert into public.athletes (email, first_name, last_name, plan, is_test, data) values (
    v_local || '+baseline@' || v_domain, 'Tom', 'Tester', 'baseline', true,
    jsonb_build_object(
      'schema', 2,
      'contact', jsonb_build_object('firstName','Tom','lastName','Tester','email', v_local || '+baseline@' || v_domain),
      'profile', jsonb_build_object('age', 22, 'gender','Male', 'level','College'),
      'onboarding', jsonb_build_object('done', false),
      'createdAt', to_char(d0 - 4, fmt)
    ));

  -- 5. Tour, adult, everything fine (control player)
  insert into public.athletes (email, first_name, last_name, plan, is_test, data) values (
    v_local || '+tour2@' || v_domain, 'Nina', 'Tester', 'tour', true,
    jsonb_build_object(
      'schema', 2,
      'contact', jsonb_build_object('firstName','Nina','lastName','Tester','email', v_local || '+tour2@' || v_domain),
      'profile', jsonb_build_object('age', 27, 'gender','Female', 'level','WTA 600'),
      'onboarding', jsonb_build_object('done', true, 'completedAt', to_char(d0 - 60, fmt), 'surfaces', jsonb_build_object('Hard', 60, 'Clay', 40)),
      'baseline', jsonb_build_object('status','approved','submittedAt', to_char(d0 - 55, fmt),
         'results', jsonb_build_object('jump1', jsonb_build_object('x',205), 'shuttle', jsonb_build_object('x',8.9), 'tread_speed', jsonb_build_object('x',14))),
      'sessions', jsonb_build_object(to_char(d0 - 1, fmt), jsonb_build_object('done',true,'type','Power','rpe',65)),
      'checkins', jsonb_build_object(to_char(d0, fmt), jsonb_build_object('sleepQ',85,'fatigue',20,'mood',0,'sore',10,'pain',false))
    ));

  -- Leads
  insert into public.leads (name, email, recommended, status, is_test, created_at) values
    ('Alex Lead',  v_local || '+lead1@' || v_domain, 'match_play', 'new', true, now() - interval '1 day'),
    ('Jordan Lead', v_local || '+lead2@' || v_domain, 'tour', 'new', true, now() - interval '5 days'),
    ('Sam Lead',   v_local || '+lead3@' || v_domain, 'rally', 'contacted', true, now() - interval '9 days');
end $$;
