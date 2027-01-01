-- Group join requests. Run once on a database that already has the Pulse schema.
begin;

create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_group_join_requests_group_status_created
  on public.group_join_requests(group_id, status, created_at);
create index if not exists idx_group_join_requests_user_group_status
  on public.group_join_requests(user_id, group_id, status);
create unique index if not exists idx_group_join_requests_unique_pending
  on public.group_join_requests(group_id, user_id)
  where status = 'pending';

alter table public.group_join_requests enable row level security;

drop policy if exists "group_join_requests_select_admin_or_self" on public.group_join_requests;
create policy "group_join_requests_select_admin_or_self"
on public.group_join_requests
for select
to authenticated
using (
  public.is_group_admin(group_id)
  or user_id = auth.uid()
);

drop policy if exists "group_join_requests_insert_self_pending" on public.group_join_requests;
create policy "group_join_requests_insert_self_pending"
on public.group_join_requests
for insert
to authenticated
with check (
  user_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and not public.is_group_member(group_id)
);

create or replace function public.review_group_join_request(
  target_request_id uuid,
  approve boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  join_request public.group_join_requests%rowtype;
  added_count integer := 0;
begin
  select * into join_request
  from public.group_join_requests r
  where r.id = target_request_id
  for update;

  if join_request.id is null
    or current_user_id is null
    or not public.is_group_admin(join_request.group_id, current_user_id) then
    raise exception 'Admin access required';
  end if;

  if join_request.status <> 'pending' then
    raise exception 'Join request is no longer pending';
  end if;

  update public.group_join_requests
  set status = case when approve then 'approved' else 'denied' end,
      reviewed_by = current_user_id,
      reviewed_at = now()
  where id = target_request_id;

  if approve then
    insert into public.group_members (user_id, group_id, role)
    values (join_request.user_id, join_request.group_id, 'member')
    on conflict (user_id, group_id) do nothing;

    get diagnostics added_count = row_count;

    if added_count > 0 then
      insert into public.group_membership_history (group_id, user_id, action, acted_by)
      values (join_request.group_id, join_request.user_id, 'joined', current_user_id);
    end if;
  end if;
end;
$$;

revoke all on function public.review_group_join_request(uuid, boolean) from public;
grant execute on function public.review_group_join_request(uuid, boolean) to authenticated;

-- Members are only added by security definer functions, so nobody can add themselves to a group.
drop policy if exists "group_members_insert_self" on public.group_members;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'votes'
  ) then
    alter publication supabase_realtime add table public.votes;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_members'
  ) then
    alter publication supabase_realtime add table public.group_members;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_membership_history'
  ) then
    alter publication supabase_realtime add table public.group_membership_history;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'invites'
  ) then
    alter publication supabase_realtime add table public.invites;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_join_requests'
  ) then
    alter publication supabase_realtime add table public.group_join_requests;
  end if;
end;
$$;

commit;
