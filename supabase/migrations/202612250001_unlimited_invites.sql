begin;

create or replace function public.create_booth_invite(p_hash text, p_countdown integer, p_pose text)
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
  insert into booth_private.invitations (token_hash, host_id, countdown, pose)
  values (decode(p_hash, 'hex'), owner_id, p_countdown, p_pose)
  returning jsonb_build_object('id', id, 'expires', expires_at) into result;
  return result;
end $$;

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

  insert into booth_private.invitations (token_hash, host_id, countdown, pose, layout, filter, reveal, sequence, photos)
  values (decode(p_hash, 'hex'), owner_id, p_countdown, p_pose, p_layout, p_filter, p_reveal, p_sequence, p_photos)
  returning jsonb_build_object('id', id, 'expires', expires_at) into result;
  return result;
end $$;

revoke execute on function public.create_booth_invite(text,integer,text),
  public.create_pair_invite(text,integer,text,text,text,text,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.create_booth_invite(text,integer,text),
  public.create_pair_invite(text,integer,text,text,text,text,jsonb,jsonb)
  to authenticated;

commit;
