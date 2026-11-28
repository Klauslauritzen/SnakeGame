-- Setup of the shared leaderboard in Supabase.
-- Run the whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Everyone can read the leaderboard and add games. Nobody can change or delete games (only you can, in Supabase).
-- Note: the policy names below are the ones already in the database, so they are kept as they are.

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name       text not null check (char_length(name) between 1 and 12),
  score      integer not null default 0 check (score between 0 and 100000000),
  fruits     integer not null default 0 check (fruits between 0 and 1000),
  birds      integer not null default 0 check (birds between 0 and 1000),
  powerups   integer not null default 0 check (powerups between 0 and 1000),
  specials   integer not null default 0 check (specials between 0 and 1000),
  combo      integer not null default 0 check (combo between 0 and 2000),
  time       integer not null default 0 check (time between 0 and 36000)
);

-- Indexes for the leaderboards
create index if not exists scores_score_idx  on public.scores (score desc);
create index if not exists scores_fruits_idx on public.scores (fruits desc);
create index if not exists scores_time_idx   on public.scores (time desc);
create index if not exists scores_combo_idx  on public.scores (combo desc);

-- Row Level Security: only what the policies below allow is possible
alter table public.scores enable row level security;

drop policy if exists "Alle kan se top-listen" on public.scores;
create policy "Alle kan se top-listen" on public.scores
  for select to anon using (true);

drop policy if exists "Alle kan tilføje et spil" on public.scores;
create policy "Alle kan tilføje et spil" on public.scores
  for insert to anon with check (true);

grant select, insert on public.scores to anon;

-- Added later: mobile and desktop each have their own leaderboard
alter table public.scores add column if not exists mobile boolean not null default false;
create index if not exists scores_mobile_score_idx on public.scores (mobile, score desc);

-- Added later: leaderboards for today, this week, this month and all time.
-- Returns every game in the top 100 on one of the leaderboards (points, fruits, time, combo, birds)
-- for each period, device and game mode. The period starts are sent from the browser in the player's own time
create or replace function public.top_scores(day_start timestamptz, week_start timestamptz, month_start timestamptz, max_rows int default 100)
returns setof public.scores
language sql
stable
security invoker
set search_path = ''
as $$
  with periods(p_start) as (
    values ('-infinity'::timestamptz), (month_start), (week_start), (day_start)
  ),
  ranked as (
    select s.id,
      row_number() over (partition by p.p_start, s.mobile, s.mode order by s.score desc, s.fruits desc, s.id) as r_score,
      row_number() over (partition by p.p_start, s.mobile, s.mode order by s.fruits desc, s.score desc, s.id) as r_fruits,
      row_number() over (partition by p.p_start, s.mobile, s.mode order by s.time desc, s.score desc, s.id) as r_time,
      row_number() over (partition by p.p_start, s.mobile, s.mode order by s.combo desc, s.score desc, s.id) as r_combo,
      row_number() over (partition by p.p_start, s.mobile, s.mode order by s.birds desc, s.score desc, s.id) as r_birds
    from public.scores s
    join periods p on s.created_at >= p.p_start
  )
  select s.* from public.scores s
  where s.id in (
    select id from ranked
    where least(r_score, r_fruits, r_time, r_combo, r_birds) <= least(greatest(max_rows, 1), 100)
  );
$$;

grant execute on function public.top_scores(timestamptz, timestamptz, timestamptz, int) to anon;
create index if not exists scores_created_at_idx on public.scores (created_at);

-- Added later: details for each game. Power-ups per type (e.g. {"slow": 2, "star": 1}),
-- the snake's max length and its length when the game ended. Older games have null
alter table public.scores
  add column if not exists powerup_counts jsonb check (powerup_counts is null or (jsonb_typeof(powerup_counts) = 'object' and pg_column_size(powerup_counts) < 500)),
  add column if not exists max_length integer check (max_length between 0 and 10000),
  add column if not exists end_length integer check (end_length between 0 and 10000);

-- Added later: game mode. Classic and Birdrush each have their own leaderboards,
-- and top_scores also ranks per game mode (partition by ... s.mode)
alter table public.scores
  add column if not exists mode text not null default 'classic' check (mode in ('classic', 'birdrush'));
create index if not exists scores_mode_idx on public.scores (mode);
