-- Body measurements and goals, mirrored from the phone like the other tables (Dexie schema v3,
-- src/db/types.ts). Additive only: nothing that already exists changes. The app pulls nothing
-- from these two tables (except on a fresh install), so an edit made here is overwritten by the
-- phone's next sync.

-- One row per day; a null column was not measured that day.
create table public.measurements (
  id bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- A calendar day, not a moment. Deliberately not unique here: deleting a day on the phone and
  -- entering it again gives a new id, and the new row arrives before the old one is deleted.
  day date not null,
  body_weight_kg numeric,
  body_fat_pct numeric,
  neck_cm numeric,
  shoulders_cm numeric,
  chest_cm numeric,
  waist_cm numeric,
  hips_cm numeric,
  arm_left_cm numeric,
  arm_right_cm numeric,
  forearm_left_cm numeric,
  forearm_right_cm numeric,
  thigh_left_cm numeric,
  thigh_right_cm numeric,
  calf_left_cm numeric,
  calf_right_cm numeric,
  created_at bigint not null,
  updated_at bigint not null,
  primary key (user_id, id)
);

create table public.goals (
  id bigint not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  start_day date not null,
  -- The deadline: the last day that still counts
  end_day date not null,
  -- GoalTarget[], each { id, kind, start?, target, reachedAt? } plus, by kind:
  --   measurement: measurement ("waist", "arm"…); start is a number, or { left, right } for paired ones
  --   lift: exerciseId, exerciseName; target is { weightKg, reps }, start the same or null
  --   workouts: target is a number of workouts, no start
  targets jsonb not null default '[]'::jsonb,
  -- null = open
  closed_at bigint,
  created_at bigint not null,
  updated_at bigint not null,
  primary key (user_id, id)
);

-- Every row belongs to the signed-in user, same policy as the other tables.
alter table public.measurements enable row level security;
alter table public.goals enable row level security;

create policy "Own rows only" on public.measurements
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Own rows only" on public.goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
