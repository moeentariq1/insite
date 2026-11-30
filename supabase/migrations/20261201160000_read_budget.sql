-- Each athlete's share of the app's Strava read limit (100 per 15 min, 1,000 a day, shared by all).
-- Windows follow Strava's: quarter hours, and days in UTC.
alter table public.strava_connections
  add column reads_window bigint not null default 0,
  add column reads_in_window integer not null default 0,
  add column reads_day date,
  add column reads_in_day integer not null default 0;

-- Takes p_reads from the athlete's budget if they fit. Returns 'ok', 'window' (15-minute share used),
-- 'day' (daily share used) or 'missing' (no connection). The row lock makes parallel requests count once each.
create function public.take_strava_reads(p_athlete bigint, p_reads integer, p_window_max integer, p_day_max integer)
returns text
language plpgsql
set search_path = ''
as $$
declare
  w bigint := floor(extract(epoch from now()) / 900);
  d date := (now() at time zone 'utc')::date;
  used_w integer;
  used_d integer;
  r record;
begin
  select reads_window, reads_in_window, reads_day, reads_in_day into r
    from public.strava_connections where athlete_id = p_athlete for update;
  if not found then return 'missing'; end if;
  used_w := case when r.reads_window = w then r.reads_in_window else 0 end;
  used_d := case when r.reads_day = d then r.reads_in_day else 0 end;
  if used_d + p_reads > p_day_max then return 'day'; end if;
  if used_w + p_reads > p_window_max then return 'window'; end if;
  update public.strava_connections
    set reads_window = w, reads_in_window = used_w + p_reads, reads_day = d, reads_in_day = used_d + p_reads
    where athlete_id = p_athlete;
  return 'ok';
end;
$$;

revoke execute on function public.take_strava_reads(bigint, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.take_strava_reads(bigint, integer, integer, integer) to service_role;
