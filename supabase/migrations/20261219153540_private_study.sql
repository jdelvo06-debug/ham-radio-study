-- Apply only to a new, dedicated project. Keep signups off until the hook is enabled.
create schema study_private;
revoke all on schema study_private from public, anon, authenticated;
create table study_private.invites (digest bytea primary key);
create table study_private.signups (
  day date not null, method text not null, total bigint not null, primary key(day,method)
);
create table study_private.activity (
  learner uuid references auth.users on delete cascade, day date, primary key(learner,day)
);
create function study_private.allowed(address text) returns boolean language sql stable
security definer set search_path = '' as $$
  select exists(select from study_private.invites where digest = sha256(convert_to(lower(trim(address)),'UTF8')))
$$;
create function public.check_invite(event jsonb) returns jsonb language plpgsql
security definer set search_path = '' as $$
begin
  if study_private.allowed(event->'user'->>'email') then return '{}'::jsonb; end if;
  return '{"error":{"http_code":403,"message":"Private preview"}}'::jsonb;
end $$;
revoke all on function public.check_invite(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.check_invite(jsonb) to supabase_auth_admin;

create function study_private.guard_identity() returns trigger language plpgsql
security definer set search_path = '' as $$
begin
  if not study_private.allowed(new.email) or (tg_op = 'UPDATE' and lower(new.email) is distinct from lower(old.email))
    then raise exception 'Private preview'; end if;
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    insert into study_private.signups values ((now() at time zone 'UTC')::date,
      case when new.raw_app_meta_data->>'provider' = 'google' then 'google' else 'email' end, 1)
    on conflict(day,method) do update set total = study_private.signups.total + 1;
  end if;
  return new;
end $$;
create trigger guard_identity before insert or update of email,email_confirmed_at on auth.users
  for each row execute function study_private.guard_identity();

create function study_private.member() returns boolean language sql stable
security definer set search_path = '' as $$
  select exists(select from auth.users u join auth.sessions s on u.id=s.user_id
    where u.id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid
    and u.email_confirmed_at is not null and study_private.allowed(u.email)
    and (u.banned_until is null or u.banned_until < now()) and (s.not_after is null or s.not_after>now()))
$$;
create table public.study_progress (
  learner uuid primary key references auth.users on delete cascade,
  revision bigint not null check(revision>0),
  data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2000000
    and data @> '{"version":1,"pool":"web-tech-2026","draft":null}' and not data ? 'archivedExams')
);
alter table public.study_progress enable row level security;
revoke all on public.study_progress from public, anon, authenticated;
grant select on public.study_progress to authenticated;
create policy read_own on public.study_progress for select to authenticated
  using ((select auth.uid())=learner and (select study_private.member()));

-- A replay of an acknowledged write cannot increment revision twice.
create function study_private.commit_progress(expected bigint, snapshot jsonb) returns bigint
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
  if result is not null then
    insert into study_private.activity
      select auth.uid(),d::date from jsonb_array_elements_text(snapshot->'dates') as dates(d)
        where d ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' on conflict do nothing;
  end if;
  return result;
end $$;
create function public.commit_progress(expected bigint, snapshot jsonb) returns bigint
language sql security invoker set search_path = '' as $$
 select study_private.commit_progress(expected,snapshot)
$$;
create function public.is_member() returns boolean language sql stable security invoker set search_path = ''
 as $$ select study_private.member() $$;
revoke all on all functions in schema study_private from public,anon,authenticated;
revoke all on function public.commit_progress(bigint,jsonb),public.is_member() from public,anon,authenticated;
grant usage on schema study_private to authenticated;
grant execute on function study_private.member(),study_private.commit_progress(bigint,jsonb),
  public.commit_progress(bigint,jsonb),public.is_member() to authenticated;
