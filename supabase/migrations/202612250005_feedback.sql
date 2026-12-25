begin;

create table if not exists booth_private.feedback (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users on delete cascade,
  rating integer check (rating is null or rating between 1 and 5),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  page text not null default '/' check (char_length(page) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists feedback_author_created on booth_private.feedback (author_id, created_at desc);
alter table booth_private.feedback enable row level security;
revoke all on booth_private.feedback from public, anon, authenticated;

create or replace function public.submit_feedback(
  p_message text,
  p_rating integer default null,
  p_page text default '/'
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  cleaned text := btrim(coalesce(p_message, ''));
  safe_page text := left(coalesce(nullif(btrim(p_page), ''), '/'), 120);
  created_id uuid;
begin
  if owner_id is null then
    raise exception 'Authentication required';
  end if;
  if char_length(cleaned) < 1 or char_length(cleaned) > 1000 then
    raise exception 'Feedback must be between 1 and 1000 characters';
  end if;
  if p_rating is not null and p_rating not between 1 and 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 1));
  if (
    select count(*) from booth_private.feedback
    where author_id = owner_id and created_at > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'Please wait a few minutes before sending more feedback';
  end if;

  insert into booth_private.feedback (author_id, rating, message, page)
  values (owner_id, p_rating, cleaned, safe_page)
  returning id into created_id;
  return created_id;
end $$;

revoke execute on function public.submit_feedback(text, integer, text)
  from public, anon, authenticated;
grant execute on function public.submit_feedback(text, integer, text)
  to authenticated;

commit;
