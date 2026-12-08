create table if not exists public.recent_screenings (
  user_id uuid not null references auth.users(id) on delete cascade,
  media_type text not null check (media_type in ('movie', 'tv')),
  tmdb_id bigint not null check (tmdb_id > 0),
  title text not null,
  season integer check (season >= 0),
  episode integer check (episode > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, media_type, tmdb_id)
);

create index if not exists recent_screenings_user_time_idx
  on public.recent_screenings (user_id, updated_at desc);

drop trigger if exists recent_screenings_timestamp on public.recent_screenings;
create trigger recent_screenings_timestamp before update on public.recent_screenings
  for each row execute function public.set_updated_at();

alter table public.recent_screenings enable row level security;
drop policy if exists "own viewing history" on public.recent_screenings;
create policy "own viewing history" on public.recent_screenings
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update on public.recent_screenings to authenticated;

insert into public.recent_screenings (user_id, media_type, tmdb_id, title, updated_at)
select user_id, media_type, tmdb_id, metadata->>'title', updated_at
from public.user_movie_signals
where signal = 'view' and tmdb_id > 0 and nullif(metadata->>'title', '') is not null
on conflict do nothing;
