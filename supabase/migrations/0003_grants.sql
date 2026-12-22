-- Which tables requests may reach at all. Older Supabase projects opened every new table to the API by themselves;
-- newer ones don't, so it is written down here. Row security (0001) still decides which rows: a student with access to
-- `maps` only ever sees their own. Safe to run more than once.
grant usage on schema public to anon, authenticated, service_role;

-- The server's own key: AI cache, daily limits, answer keys, and copying a map for someone who joins a study.
grant select, insert, update, delete on all tables in schema public to service_role;

-- Signed-in students and guests.
grant select, insert, update, delete on
  public.profiles, public.subjects, public.topics, public.materials, public.maps, public.mastery, public.memories,
  public.events, public.todos, public.stacks, public.class_answers, public.pilots
  to authenticated;
grant select on public.pilot_runs, public.ai_cache to authenticated;

-- Not signed in: only what a row security rule marks as shared.
grant select on public.subjects, public.stacks to anon;
