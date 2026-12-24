-- Browsers never reach these objects. All access goes through the Next.js server
-- using the Supabase secret key (service_role).

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 40),
  size int not null check (size between 4 and 50),
  budget int not null check (budget between 1 and 1000000),
  exchange_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'drawn')),
  draw_number int not null default 0,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  wishlist text not null default '' check (char_length(wishlist) <= 500),
  is_leader boolean not null default false,
  opened_at timestamptz,
  link_used_at timestamptz,
  joined_at timestamptz not null default clock_timestamp()
);
create unique index members_group_name_key on public.members (group_id, lower(name));
create unique index members_one_leader_key on public.members (group_id) where is_leader;

create table public.assignments (
  giver_id uuid primary key references public.members (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  receiver_id uuid not null unique references public.members (id) on delete cascade,
  check (giver_id <> receiver_id)
);
create index assignments_group_id_idx on public.assignments (group_id);

create table public.access_tokens (
  token_hash text primary key,
  member_id uuid not null references public.members (id) on delete cascade,
  kind text not null check (kind in ('session', 'signin_link')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index access_tokens_member_id_idx on public.access_tokens (member_id);

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.assignments enable row level security;
alter table public.access_tokens enable row level security;

revoke all on public.groups, public.members, public.assignments, public.access_tokens
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.groups, public.members, public.assignments, public.access_tokens to service_role;

-- Functions raise 'APP:<code>' for errors that the user can act on.

create function public.xg_create_group(
  p_code text, p_name text, p_size int, p_budget int, p_exchange_at timestamptz,
  p_leader_name text, p_session_hash text
) returns void language plpgsql security invoker set search_path = '' as $$
declare v_group uuid; v_member uuid;
begin
  insert into public.groups (code, name, size, budget, exchange_at)
    values (p_code, p_name, p_size, p_budget, p_exchange_at) returning id into v_group;
  insert into public.members (group_id, name, is_leader)
    values (v_group, p_leader_name, true) returning id into v_member;
  insert into public.access_tokens (token_hash, member_id, kind, expires_at)
    values (p_session_hash, v_member, 'session', now() + interval '180 days');
end $$;

create function public.xg_join_group(
  p_code text, p_name text, p_wishlist text, p_session_hash text
) returns void language plpgsql security invoker set search_path = '' as $$
declare g public.groups; v_member uuid;
begin
  select * into g from public.groups where code = p_code for update;
  if not found then raise exception 'APP:not_found'; end if;
  if g.status <> 'open' then raise exception 'APP:already_drawn'; end if;
  if exists (select 1 from public.members where group_id = g.id and lower(name) = lower(p_name)) then
    raise exception 'APP:name_taken';
  end if;
  if (select count(*) from public.members where group_id = g.id) >= g.size then
    raise exception 'APP:group_full';
  end if;
  insert into public.members (group_id, name, wishlist)
    values (g.id, p_name, p_wishlist) returning id into v_member;
  insert into public.access_tokens (token_hash, member_id, kind, expires_at)
    values (p_session_hash, v_member, 'session', now() + interval '180 days');
end $$;

-- Group facts, plus the caller's own row when the session is valid. Never pairs.
create function public.xg_get_state(p_code text, p_session_hash text)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare g public.groups; m public.members; v_names jsonb;
begin
  select * into g from public.groups where code = p_code;
  if not found then return null; end if;
  select mm.* into m from public.members mm
    join public.access_tokens t on t.member_id = mm.id
    where t.token_hash = p_session_hash and t.kind = 'session'
      and t.expires_at > now() and mm.group_id = g.id;
  if m.is_leader then
    select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'isLeader', is_leader)
      order by joined_at, id) into v_names from public.members where group_id = g.id;
  end if;
  return jsonb_build_object(
    'group', jsonb_build_object(
      'id', g.id, 'code', g.code, 'name', g.name, 'size', g.size, 'budget', g.budget,
      'exchangeAt', g.exchange_at, 'status', g.status, 'drawNumber', g.draw_number,
      'joined', (select count(*) from public.members where group_id = g.id),
      'opened', (select count(*) from public.members where group_id = g.id and opened_at is not null),
      'leaderName', (select name from public.members where group_id = g.id and is_leader)),
    'me', case when m.id is null then null else jsonb_build_object(
      'id', m.id, 'name', m.name, 'isLeader', m.is_leader, 'wishlist', m.wishlist,
      'opened', m.opened_at is not null, 'linkUsedAt', m.link_used_at) end,
    'members', v_names);
end $$;

create function public.xg_set_wishlist(p_group uuid, p_member uuid, p_wishlist text)
returns void language plpgsql security invoker set search_path = '' as $$
declare g public.groups;
begin
  select * into g from public.groups where id = p_group for update;
  if g.status <> 'open' then raise exception 'APP:already_drawn'; end if;
  update public.members set wishlist = p_wishlist where id = p_member and group_id = p_group;
end $$;

create function public.xg_set_size(p_group uuid, p_size int)
returns void language plpgsql security invoker set search_path = '' as $$
declare g public.groups;
begin
  select * into g from public.groups where id = p_group for update;
  if g.status <> 'open' then raise exception 'APP:already_drawn'; end if;
  if p_size < (select count(*) from public.members where group_id = p_group) then
    raise exception 'APP:size_too_small';
  end if;
  update public.groups set size = p_size where id = p_group;
end $$;

create function public.xg_remove_member(p_group uuid, p_member uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare g public.groups;
begin
  select * into g from public.groups where id = p_group for update;
  if g.status <> 'open' then raise exception 'APP:already_drawn'; end if;
  delete from public.members where id = p_member and group_id = p_group and not is_leader;
  if not found then raise exception 'APP:member_not_found'; end if;
end $$;

-- p_pairs maps each giver id to a receiver id.
create function public.xg_commit_draw(p_group uuid, p_pairs jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare g public.groups; v_members text[]; v_givers text[];
begin
  select * into g from public.groups where id = p_group for update;
  if not found then raise exception 'APP:not_found'; end if;
  if g.status <> 'open' then raise exception 'APP:already_drawn'; end if;
  v_members := array(select id::text from public.members where group_id = p_group order by id::text collate "C");
  v_givers := array(select k from jsonb_object_keys(p_pairs) k order by k collate "C");
  if v_members <> v_givers then raise exception 'APP:list_changed'; end if;
  if cardinality(v_members) <> g.size then raise exception 'APP:not_full'; end if;
  insert into public.assignments (giver_id, group_id, receiver_id)
    select key::uuid, p_group, value::uuid from jsonb_each_text(p_pairs) order by key;
  update public.groups set status = 'drawn', draw_number = draw_number + 1 where id = p_group;
end $$;

create function public.xg_remove_and_redraw(p_group uuid, p_member uuid, p_draw_number int, p_pairs jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare g public.groups; v_members text[]; v_givers text[];
begin
  select * into g from public.groups where id = p_group for update;
  if g.status <> 'drawn' or g.draw_number <> p_draw_number then raise exception 'APP:list_changed'; end if;
  delete from public.members where id = p_member and group_id = p_group and not is_leader;
  if not found then raise exception 'APP:member_not_found'; end if;
  v_members := array(select id::text from public.members where group_id = p_group order by id::text collate "C");
  v_givers := array(select k from jsonb_object_keys(p_pairs) k order by k collate "C");
  if v_members <> v_givers then raise exception 'APP:list_changed'; end if;
  if cardinality(v_members) < 4 then raise exception 'APP:too_few'; end if;
  delete from public.assignments where group_id = p_group;
  insert into public.assignments (giver_id, group_id, receiver_id)
    select key::uuid, p_group, value::uuid from jsonb_each_text(p_pairs) order by key;
  update public.members set opened_at = null where group_id = p_group;
  update public.groups set draw_number = draw_number + 1, size = cardinality(v_members) where id = p_group;
end $$;

-- Returns only the caller's own match and marks it opened.
create function public.xg_open_assignment(p_member uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_group uuid; v_gift jsonb;
begin
  select group_id into v_group from public.members where id = p_member;
  perform 1 from public.groups where id = v_group for update;
  select jsonb_build_object('name', m.name, 'wishlist', m.wishlist) into v_gift
    from public.assignments a join public.members m on m.id = a.receiver_id
    where a.giver_id = p_member;
  if not found then raise exception 'APP:not_drawn'; end if;
  update public.members set opened_at = coalesce(opened_at, now()) where id = p_member;
  return v_gift;
end $$;

create function public.xg_create_link(p_group uuid, p_member uuid, p_token_hash text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.members where id = p_member and group_id = p_group for update;
  if not found then raise exception 'APP:member_not_found'; end if;
  delete from public.access_tokens where member_id = p_member and kind = 'signin_link';
  insert into public.access_tokens (token_hash, member_id, kind, expires_at)
    values (p_token_hash, p_member, 'signin_link', now() + interval '24 hours');
end $$;

create function public.xg_peek_link(p_token_hash text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('name', m.name, 'groupName', g.name)
  from public.access_tokens t
  join public.members m on m.id = t.member_id
  join public.groups g on g.id = m.group_id
  where t.token_hash = p_token_hash and t.kind = 'signin_link'
    and t.used_at is null and t.expires_at > now();
$$;

create function public.xg_use_link(p_token_hash text, p_session_hash text)
returns text language plpgsql security invoker set search_path = '' as $$
declare v_member uuid; v_code text;
begin
  update public.access_tokens set used_at = now()
    where token_hash = p_token_hash and kind = 'signin_link' and used_at is null and expires_at > now()
    returning member_id into v_member;
  if not found then raise exception 'APP:link_invalid'; end if;
  update public.members set link_used_at = now() where id = v_member;
  insert into public.access_tokens (token_hash, member_id, kind, expires_at)
    values (p_session_hash, v_member, 'session', now() + interval '180 days');
  select g.code into v_code from public.groups g
    join public.members m on m.group_id = g.id where m.id = v_member;
  return v_code;
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'xg\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
