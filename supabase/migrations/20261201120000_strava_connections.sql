-- Token store for connected Strava athletes, plus an append-only log of connects and disconnects.
-- Only the server reaches these tables, with the secret key. RLS is on with no policies, so the
-- public (anon) and authenticated roles can read or write nothing.

create type public.connection_event_kind as enum (
  'connected',
  'disconnected_by_athlete',
  'disconnected_by_admin',
  'disconnected_inactive',
  'revoked_on_strava'
);

create table public.strava_connections (
  id uuid primary key default gen_random_uuid(),
  athlete_id bigint not null unique,
  -- AES-256-GCM sealed in the app with TOKEN_KEY; the database never holds a usable token.
  access_token_sealed text not null,
  refresh_token_sealed text not null,
  access_expires_at timestamptz not null,
  connected_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  terms_version text not null,
  terms_accepted_at timestamptz not null
);
create index strava_connections_last_seen_idx on public.strava_connections (last_seen_at);

create table public.connection_events (
  id uuid primary key default gen_random_uuid(),
  athlete_id bigint not null,
  kind public.connection_event_kind not null,
  -- Whether Strava confirmed the revoke, for disconnect events. Null for 'connected'.
  strava_confirmed boolean,
  at timestamptz not null default now()
);
create index connection_events_athlete_idx on public.connection_events (athlete_id, at desc);

alter table public.strava_connections enable row level security;
alter table public.connection_events enable row level security;
revoke all on public.strava_connections from anon, authenticated;
revoke all on public.connection_events from anon, authenticated;

-- The event log is append-only, for every role including the server's.
create function public.reject_event_change() returns trigger language plpgsql as $$
begin
  raise exception 'connection_events is append-only';
end;
$$;
create trigger connection_events_append_only
  before update or delete on public.connection_events
  for each row execute function public.reject_event_change();
revoke all on function public.reject_event_change() from public, anon, authenticated;
