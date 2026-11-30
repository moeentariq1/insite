-- Explicit grants for the server's role (new public tables are no longer auto-granted to the
-- Data API roles), and a marker so a removal Strava did not confirm doesn't block the nightly batch.
grant select, insert, update, delete on public.strava_connections to service_role;
grant select, insert, delete on public.connection_events to service_role;

alter table public.strava_connections add column disconnect_failed_at timestamptz;
