begin;

create or replace function public.accept_booth_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  guest uuid := auth.uid();
  entry booth_private.invitations;
begin
  if guest is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('error', 'unavailable');
  end if;
  select * into entry from booth_private.invitations
    where token_hash = sha256(convert_to(p_token, 'UTF8')) for update;
  if not found then
    return jsonb_build_object('error', 'unavailable');
  end if;
  if entry.revoked then
    return jsonb_build_object('error', 'revoked');
  end if;
  if entry.expires_at <= now() then
    return jsonb_build_object('error', 'expired');
  end if;

  if entry.photos is null then
    if entry.host_id = guest then
      return jsonb_build_object('error', 'own_link');
    end if;
    if entry.guest_id is not null and entry.guest_id <> guest then
      return jsonb_build_object('error', 'used');
    end if;
  end if;

  -- Skip recording the host as a guest so the table check constraint holds
  -- and host self-opens do not mark the invite as opened by person 2.
  if entry.host_id <> guest then
    update booth_private.invitations
       set guest_id = coalesce(guest_id, guest),
           guest_ids = case
             when guest = any(guest_ids) or cardinality(guest_ids) >= 500 then guest_ids
             else array_append(guest_ids, guest)
           end
     where id = entry.id;
  end if;

  if entry.photos is null then
    return jsonb_build_object('id', entry.id, 'countdown', entry.countdown, 'pose', entry.pose);
  end if;
  return jsonb_build_object(
    'id', entry.id,
    'countdown', entry.countdown,
    'pose', entry.pose,
    'layout', entry.layout,
    'filter', entry.filter,
    'reveal', entry.reveal,
    'sequence', entry.sequence,
    'photos', entry.photos
  );
end $$;

revoke execute on function public.accept_booth_invite(text)
  from public, anon, authenticated;
grant execute on function public.accept_booth_invite(text)
  to authenticated;

commit;
