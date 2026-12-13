-- Deploy the compatible client first. IDs can overlap between movies and series.
-- The new index is built before the old key is retired. No existing rows change.
begin;
set local lock_timeout = '5s';

create unique index if not exists user_movie_signals_by_media
  on public.user_movie_signals(user_id, tmdb_id, media_type, signal);

alter table public.user_movie_signals
  drop constraint if exists user_movie_signals_user_id_tmdb_id_signal_key;

notify pgrst, 'reload schema';
commit;
