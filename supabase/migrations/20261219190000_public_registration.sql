-- Shared by the before-user-created hook, identity trigger and live membership
-- check. Email confirmation and the owner/session checks remain mandatory.
-- The private invite hashes are retained for preview and rollback.
create or replace function study_private.allowed(address text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(length(trim(address)) between 3 and 254 and
    position('@' in trim(address)) > 1, false)
$$;

create or replace function study_private.commit_progress(expected bigint, snapshot jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare result bigint;
begin
  if not study_private.member() then raise insufficient_privilege; end if;
  if expected=0 then
    insert into public.study_progress values(auth.uid(),1,snapshot)
      on conflict do nothing returning revision into result;
  else
    update public.study_progress set revision=revision+1,data=snapshot
      where learner=auth.uid() and revision=expected returning revision into result;
  end if;
  -- Preserve legacy snapshots, but bound their reporting projection.
  if result is not null and jsonb_typeof(snapshot->'dates') = 'array' then
    if jsonb_array_length(snapshot->'dates') <= 4096 then
      insert into study_private.activity
        select distinct auth.uid(), d::date
        from jsonb_array_elements_text(snapshot->'dates') as dates(d)
        where d ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
          and d between '2026-07-01' and
            to_char((now() at time zone 'UTC')::date + 1, 'YYYY-MM-DD')
        on conflict do nothing;
    end if;
  end if;
  return result;
end $$;
