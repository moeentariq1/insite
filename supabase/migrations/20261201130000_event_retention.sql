-- connection_events stays append-only, except that entries older than one year may be deleted
-- (the privacy notice promises that retention; the daily job removes them).
create or replace function public.reject_event_change() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and old.at < now() - interval '1 year' then
    return old;
  end if;
  raise exception 'connection_events is append-only';
end;
$$;
