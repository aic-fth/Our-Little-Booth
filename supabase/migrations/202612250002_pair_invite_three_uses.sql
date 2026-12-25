begin;

alter table booth_private.invitations
  add column if not exists max_uses integer not null default 1 check (max_uses between 1 and 3),
  add column if not exists guest_ids uuid[] not null default '{}';

update booth_private.invitations
   set max_uses = case when photos is null then 1 else 3 end,
       guest_ids = case when guest_id is null then '{}' else array[guest_id] end;

create or replace function public.create_pair_invite(
  p_hash text,
  p_countdown integer,
  p_pose text,
  p_layout text,
  p_filter text,
  p_reveal text,
  p_sequence jsonb,
  p_photos jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  expected_count integer;
  item text;
  result jsonb;
begin
  if owner_id is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid invitation';
  end if;
  if p_layout is null or p_filter is null or p_reveal is null then
    raise exception 'Invalid invitation settings';
  end if;
  if p_sequence is null or jsonb_typeof(p_sequence) <> 'array' or jsonb_array_length(p_sequence) <> 4 then
    raise exception 'Invalid pose sequence';
  end if;
  for item in select jsonb_array_elements_text(p_sequence) loop
    if item not in (
      'Freestyle','Complete the Heart','Blow a Kiss','Look at Each Other',
      'Lean Together','Mirror Pose','Funny Faces','Smile','Peace','Wink',
      'Look up','Laugh','Wave'
    ) then
      raise exception 'Invalid pose prompt';
    end if;
  end loop;
  expected_count := case when p_layout = 'Polaroid' then 1 when p_layout = 'Mini' then 3 else 4 end;
  if p_photos is null or jsonb_typeof(p_photos) <> 'array' or jsonb_array_length(p_photos) <> expected_count then
    raise exception 'Invalid photo count';
  end if;
  if octet_length(p_photos::text) > 2000000 then
    raise exception 'Photos exceed size limit';
  end if;
  for item in select jsonb_array_elements_text(p_photos) loop
    if item not like 'data:image/jpeg;base64,%' and item not like 'data:image/png;base64,%' then
      raise exception 'Invalid photo format';
    end if;
  end loop;

  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  delete from booth_private.invitations where expires_at <= now();

  insert into booth_private.invitations (token_hash, host_id, countdown, pose, layout, filter, reveal, sequence, photos, max_uses)
  values (decode(p_hash, 'hex'), owner_id, p_countdown, p_pose, p_layout, p_filter, p_reveal, p_sequence, p_photos, 3)
  returning jsonb_build_object('id', id, 'expires', expires_at) into result;
  return result;
end $$;

create or replace function public.manage_booth_invite(p_id uuid, p_revoke boolean)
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
  if cardinality(entry.guest_ids) >= entry.max_uses then return 'accepted'; end if;
  return 'pending';
end $$;

create or replace function public.accept_booth_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  guest uuid := auth.uid();
  result jsonb;
begin
  if guest is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
  -- Atomic claim up to max_uses distinct recipients; existing claimants stay idempotent.
  update booth_private.invitations
     set guest_id = coalesce(guest_id, guest),
         guest_ids = case when guest = any(guest_ids) then guest_ids else array_append(guest_ids, guest) end
   where token_hash = sha256(convert_to(p_token, 'UTF8'))
     and host_id <> guest
     and (guest = any(guest_ids) or cardinality(guest_ids) < max_uses)
     and not revoked and expires_at > now()
   returning case
     when photos is null then jsonb_build_object('id', id, 'countdown', countdown, 'pose', pose)
     else jsonb_build_object(
       'id', id,
       'countdown', countdown,
       'pose', pose,
       'layout', layout,
       'filter', filter,
       'reveal', reveal,
       'sequence', sequence,
       'photos', photos
     )
   end into result;
  return result;
end $$;

commit;
