-- An app-wide ceiling under Strava's own limit (100 per 15 min, 1,000 a day), so several runners
-- connecting at once get Insite's own "busy" answer instead of using up Strava's limit for everyone.
create table public.app_read_budget (
  id smallint primary key check (id = 1),
  reads_window bigint not null default 0,
  reads_in_window integer not null default 0,
  reads_day date,
  reads_in_day integer not null default 0
);
insert into public.app_read_budget (id) values (1);

alter table public.app_read_budget enable row level security;
create policy "no public access" on public.app_read_budget as restrictive for all to anon, authenticated using (false) with check (false);
grant select, update on public.app_read_budget to service_role;

drop function public.take_strava_reads(bigint, integer, integer, integer);

-- Takes p_reads from both the athlete's share and the app's ceiling, or from neither.
-- Returns 'ok', 'window' / 'day' (athlete's share used), 'app_window' / 'app_day' (app ceiling reached)
-- or 'missing' (no connection). Row locks, app row first, keep parallel requests from double-spending.
create function public.take_strava_reads(
  p_athlete bigint, p_reads integer, p_window_max integer, p_day_max integer, p_app_window_max integer, p_app_day_max integer
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  w bigint := floor(extract(epoch from now()) / 900);
  d date := (now() at time zone 'utc')::date;
  app record;
  r record;
  app_w integer;
  app_d integer;
  used_w integer;
  used_d integer;
begin
  select reads_window, reads_in_window, reads_day, reads_in_day into app from public.app_read_budget where id = 1 for update;
  select reads_window, reads_in_window, reads_day, reads_in_day into r
    from public.strava_connections where athlete_id = p_athlete for update;
  if not found then return 'missing'; end if;
  app_w := case when app.reads_window = w then app.reads_in_window else 0 end;
  app_d := case when app.reads_day = d then app.reads_in_day else 0 end;
  used_w := case when r.reads_window = w then r.reads_in_window else 0 end;
  used_d := case when r.reads_day = d then r.reads_in_day else 0 end;
  if used_d + p_reads > p_day_max then return 'day'; end if;
  if used_w + p_reads > p_window_max then return 'window'; end if;
  if app_d + p_reads > p_app_day_max then return 'app_day'; end if;
  if app_w + p_reads > p_app_window_max then return 'app_window'; end if;
  update public.app_read_budget
    set reads_window = w, reads_in_window = app_w + p_reads, reads_day = d, reads_in_day = app_d + p_reads
    where id = 1;
  update public.strava_connections
    set reads_window = w, reads_in_window = used_w + p_reads, reads_day = d, reads_in_day = used_d + p_reads
    where athlete_id = p_athlete;
  return 'ok';
end;
$$;

revoke execute on function public.take_strava_reads(bigint, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.take_strava_reads(bigint, integer, integer, integer, integer, integer) to service_role;
