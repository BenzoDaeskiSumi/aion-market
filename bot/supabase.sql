-- Lets the Discord bot read a user's favourites from their Discord id (run once in Supabase → SQL Editor).
-- Only the secret/service key can call it: the public anon key and logged-in users cannot.
create or replace function public.favorites_by_discord(did text)
returns table (favorites text[], server_id int)
language sql stable security definer set search_path = public, auth
as $$
  select p.favorites, p.server_id
  from auth.identities i join public.profiles p on p.id = i.user_id
  where i.provider = 'discord' and i.provider_id = did
  limit 1
$$;
revoke all on function public.favorites_by_discord(text) from public, anon, authenticated;
grant execute on function public.favorites_by_discord(text) to service_role;

-- Lets the bot's ⭐ button add/remove a favourite (same table the site writes).
create or replace function public.set_favorites_by_discord(did text, f text[])
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
begin
  update public.profiles p set favorites = f, updated_at = now()
  from auth.identities i where i.user_id = p.id and i.provider = 'discord' and i.provider_id = did;
  return found;
end $$;
revoke all on function public.set_favorites_by_discord(text, text[]) from public, anon, authenticated;
grant execute on function public.set_favorites_by_discord(text, text[]) to service_role;

-- Price alerts (profiles.alerts = [{item, server, price, dir}]), used by /avviso and the 15-minute check.
create or replace function public.alerts_by_discord(did text)
returns table (alerts jsonb)
language sql stable security definer set search_path = public, auth
as $$
  select p.alerts from auth.identities i join public.profiles p on p.id = i.user_id
  where i.provider = 'discord' and i.provider_id = did limit 1
$$;
create or replace function public.set_alerts_by_discord(did text, a jsonb)
returns boolean
language plpgsql security definer set search_path = public, auth
as $$
begin
  update public.profiles p set alerts = a, updated_at = now()
  from auth.identities i where i.user_id = p.id and i.provider = 'discord' and i.provider_id = did;
  return found;
end $$;
create or replace function public.all_alerts()
returns table (discord_id text, alerts jsonb)
language sql stable security definer set search_path = public, auth
as $$
  select i.provider_id, p.alerts from auth.identities i join public.profiles p on p.id = i.user_id
  where i.provider = 'discord' and jsonb_array_length(p.alerts) > 0
$$;
revoke all on function public.alerts_by_discord(text) from public, anon, authenticated;
revoke all on function public.set_alerts_by_discord(text, jsonb) from public, anon, authenticated;
revoke all on function public.all_alerts() from public, anon, authenticated;
grant execute on function public.alerts_by_discord(text) to service_role;
grant execute on function public.set_alerts_by_discord(text, jsonb) to service_role;
grant execute on function public.all_alerts() to service_role;

-- Lets a logged-in user delete their own account from the site ("Elimina account"); the profile row goes with it (on delete cascade).
create or replace function public.delete_my_account()
returns void
language sql security definer set search_path = public, auth
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ===== 27 Nov 2026: extra features for logged-in users (run once in Supabase → SQL Editor; safe to run again) =====
-- 1) Per-user data kept in the account by aion2italia.com: data = {ls: {localStorage key: {v, t}}, dm: bool, digest: bool}
--    (Daevanion builds, calculator simulations, ingredients you own; DM alerts; evening digest of favourites). Each user only their own row (existing RLS).
alter table public.profiles add column if not exists data jsonb not null default '{}'::jsonb;

-- 2) Verified characters (written by Alberto, the verification bot) and their daily Combat Power / Gear Score, by Discord id.
--    No policies: only the functions below read or write them. A logged-in user reads only their own (my_member / my_progress).
create table if not exists public.members (
  discord_id text primary key, server int not null, char_id text not null, name text, cls text, race text, cp int, gs int,
  updated_at timestamptz not null default now());
create table if not exists public.progress (
  discord_id text not null, char_id text not null, day date not null, cp int, gs int, primary key (discord_id, char_id, day));
alter table public.members enable row level security;
alter table public.progress enable row level security;

create or replace function public.record_members(m jsonb)      -- Alberto: [{did, server, id, name, cls, race, cp, gs}]
returns int
language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  insert into public.members (discord_id, server, char_id, name, cls, race, cp, gs, updated_at)
  select x->>'did', (x->>'server')::int, x->>'id', x->>'name', x->>'cls', x->>'race', (x->>'cp')::int, (x->>'gs')::int, now() from jsonb_array_elements(m) x
  on conflict (discord_id) do update set server = excluded.server, char_id = excluded.char_id, name = excluded.name, cls = excluded.cls,
    race = excluded.race, cp = excluded.cp, gs = excluded.gs, updated_at = now();
  insert into public.progress (discord_id, char_id, day, cp, gs)
  select x->>'did', x->>'id', (now() at time zone 'Europe/Rome')::date, (x->>'cp')::int, (x->>'gs')::int from jsonb_array_elements(m) x
  on conflict (discord_id, char_id, day) do update set cp = excluded.cp, gs = excluded.gs;
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.forget_member(did text)       -- Alberto's /verifica-rimuovi
returns void
language sql security definer set search_path = public
as $$
  delete from public.progress where discord_id = did;
  delete from public.members where discord_id = did;
$$;
create or replace function public.my_member()
returns setof public.members
language sql stable security definer set search_path = public, auth
as $$
  select m.* from public.members m join auth.identities i on i.provider = 'discord' and i.provider_id = m.discord_id
  where i.user_id = auth.uid() limit 1
$$;
create or replace function public.my_progress()
returns table (day date, cp int, gs int)
language sql stable security definer set search_path = public, auth
as $$
  select p.day, p.cp, p.gs from public.progress p
  join public.members m on m.discord_id = p.discord_id and m.char_id = p.char_id
  join auth.identities i on i.provider = 'discord' and i.provider_id = m.discord_id
  where i.user_id = auth.uid() order by p.day
$$;

-- 3) Mauro: price alerts with the user's choice (DM or the alerts channel), and who wants the evening digest of their favourites.
create or replace function public.all_alerts2()
returns table (discord_id text, alerts jsonb, dm boolean)
language sql stable security definer set search_path = public, auth
as $$
  select i.provider_id, p.alerts, coalesce((p.data->>'dm')::boolean, false) from auth.identities i join public.profiles p on p.id = i.user_id
  where i.provider = 'discord' and jsonb_array_length(p.alerts) > 0
$$;
create or replace function public.digest_users()
returns table (discord_id text, favorites text[], server_id int)
language sql stable security definer set search_path = public, auth
as $$
  select i.provider_id, p.favorites, p.server_id from auth.identities i join public.profiles p on p.id = i.user_id
  where i.provider = 'discord' and coalesce((p.data->>'digest')::boolean, false) and coalesce(array_length(p.favorites, 1), 0) > 0
  order by i.provider_id
$$;

revoke all on function public.record_members(jsonb) from public, anon, authenticated;
revoke all on function public.forget_member(text) from public, anon, authenticated;
revoke all on function public.all_alerts2() from public, anon, authenticated;
revoke all on function public.digest_users() from public, anon, authenticated;
grant execute on function public.record_members(jsonb) to service_role;
grant execute on function public.forget_member(text) to service_role;
grant execute on function public.all_alerts2() to service_role;
grant execute on function public.digest_users() to service_role;
revoke all on function public.my_member() from public, anon;
revoke all on function public.my_progress() from public, anon;
grant execute on function public.my_member() to authenticated;
grant execute on function public.my_progress() to authenticated;
