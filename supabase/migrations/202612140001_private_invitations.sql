begin;

create schema if not exists booth_private;
revoke all on schema booth_private from public, anon, authenticated;

create table booth_private.invitations (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea unique not null check (octet_length(token_hash) = 32),
  host_id uuid not null references auth.users on delete cascade,
  guest_id uuid references auth.users on delete cascade,
  countdown integer not null check (countdown in (3, 5, 10)),
  pose text not null check (pose in ('Freestyle','Match My Pose','Complete My Pose','Surprise Me')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  revoked boolean not null default false,
  check (guest_id is distinct from host_id)
);
create index invitations_host on booth_private.invitations (host_id, created_at);
create index invitations_expiry on booth_private.invitations (expires_at);
alter table booth_private.invitations enable row level security;
revoke all on booth_private.invitations from public, anon, authenticated;

-- Only these narrowly scoped operations are exposed through PostgREST.
create function public.create_booth_invite(p_hash text, p_countdown integer, p_pose text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  result jsonb;
begin
  if owner_id is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid invitation';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  delete from booth_private.invitations where expires_at <= now();
  if (select count(*) from booth_private.invitations where host_id = owner_id) >= 10 then
    raise exception 'Invitation limit reached';
  end if;
  insert into booth_private.invitations (token_hash, host_id, countdown, pose)
  values (decode(p_hash, 'hex'), owner_id, p_countdown, p_pose)
  returning jsonb_build_object('id', id, 'expires', expires_at) into result;
  return result;
end $$;

create function public.manage_booth_invite(p_id uuid, p_revoke boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  entry booth_private.invitations;
begin
  select * into entry from booth_private.invitations
    where id = p_id and host_id = auth.uid() for update;
  if not found or entry.expires_at <= now() then return 'unavailable'; end if;
  if entry.revoked then return 'revoked'; end if;
  if p_revoke then
    update booth_private.invitations set revoked = true where id = entry.id;
    return 'revoked';
  end if;
  if entry.guest_id is not null then return 'accepted'; end if;
  return 'pending';
end $$;

create function public.accept_booth_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  guest uuid := auth.uid();
  result jsonb;
begin
  if guest is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
  -- One atomic claim, including when two recipients submit concurrently.
  update booth_private.invitations set guest_id = guest
    where token_hash = sha256(convert_to(p_token, 'UTF8'))
      and host_id <> guest and (guest_id is null or guest_id = guest)
      and not revoked and expires_at > now()
    returning jsonb_build_object('id', id, 'countdown', countdown, 'pose', pose) into result;
  return result;
end $$;

revoke execute on function public.create_booth_invite(text,integer,text),
  public.manage_booth_invite(uuid,boolean), public.accept_booth_invite(text)
  from public, anon, authenticated;
grant execute on function public.create_booth_invite(text,integer,text),
  public.manage_booth_invite(uuid,boolean), public.accept_booth_invite(text)
  to authenticated;
commit;
