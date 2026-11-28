-- =====================================================================
-- W²ander update: trip planners
-- Run once in Supabase → SQL Editor on a database that was set up with an
-- older setup.sql. Safe to run more than once.
--
--  * Every trip gets a planner (the person who created it).
--  * Anyone with a login can create trips. The planner (or admin) can
--    delete the trip, add/remove people and turn "Can edit" on or off.
--  * Everyone with a login can see the People list; only the admin
--    adds, changes or removes people.
-- =====================================================================

alter table public.trips
  add column if not exists planner_id uuid references public.members(id) on delete set null;

-- Existing trips: the creator is the planner (falls back to the admin)
update public.trips t
set planner_id = coalesce(
  (select m.id from public.members m where m.user_id = t.created_by limit 1),
  (select m.id from public.members m where m.role = 'admin' order by m.created_at limit 1)
)
where t.planner_id is null;

create or replace function public.is_trip_planner(_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.trips t
    where t.id = _trip and t.planner_id is not null and t.planner_id = public.current_member_id()
  )
$$;

create or replace function public.can_view_trip(_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_trip_planner(_trip) or exists (
    select 1 from public.trip_members tm
    join public.members m on m.id = tm.member_id
    where tm.trip_id = _trip and m.user_id = auth.uid()
  )
$$;

create or replace function public.can_edit_trip(_trip uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_trip_planner(_trip) or exists (
    select 1 from public.trip_members tm
    join public.members m on m.id = tm.member_id
    where tm.trip_id = _trip and m.user_id = auth.uid() and tm.can_edit
  )
$$;

create or replace function public.set_trip_planner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.is_admin() then
      new.planner_id := public.current_member_id();
    elsif new.planner_id is null then
      new.planner_id := public.current_member_id();
    end if;
  elsif new.planner_id is distinct from old.planner_id
        and auth.uid() is not null
        and not (public.is_admin() or old.planner_id = public.current_member_id()) then
    raise exception 'Only the trip planner can hand off the planner role';
  end if;
  return new;
end; $$;
drop trigger if exists trips_set_planner on public.trips;
create trigger trips_set_planner before insert or update on public.trips
  for each row execute function public.set_trip_planner();

-- Policies
drop policy if exists members_select on public.members;
create policy members_select on public.members for select to authenticated using (
  public.is_admin() or public.current_member_id() is not null
);

drop policy if exists trips_insert on public.trips;
create policy trips_insert on public.trips for insert to authenticated
  with check (public.current_member_id() is not null);

drop policy if exists trips_delete on public.trips;
create policy trips_delete on public.trips for delete to authenticated
  using (public.is_trip_planner(id));

drop policy if exists trip_members_admin on public.trip_members;
drop policy if exists trip_members_planner on public.trip_members;
create policy trip_members_planner on public.trip_members for all to authenticated
  using (public.is_trip_planner(trip_id)) with check (public.is_trip_planner(trip_id));

-- Function permissions
revoke execute on function public.set_trip_planner() from public, anon, authenticated;
revoke execute on function public.is_trip_planner(uuid) from public, anon;
grant execute on function public.is_trip_planner(uuid) to authenticated, service_role;
