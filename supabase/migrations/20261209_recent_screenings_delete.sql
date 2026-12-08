-- The existing owner policy also scopes DELETE to the signed-in account.
grant delete on public.recent_screenings to authenticated;
