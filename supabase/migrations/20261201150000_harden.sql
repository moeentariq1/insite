-- Hardening after Supabase's security advisor (2026-12-01).
-- 1. Pin the trigger function's search_path so no role can shadow what it calls.
alter function public.reject_event_change() set search_path = '';

-- 2. Write the default-deny down as policies: the public roles match nothing, ever.
--    (The server's role bypasses RLS; RLS stays on so a mistaken grant still exposes nothing.)
create policy "no public access" on public.strava_connections as restrictive for all to anon, authenticated using (false) with check (false);
create policy "no public access" on public.connection_events as restrictive for all to anon, authenticated using (false) with check (false);
