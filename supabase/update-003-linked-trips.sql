-- =====================================================================
-- W²ander update: linked trips
-- Run once in Supabase → SQL Editor. Safe to run more than once.
--
--  * A trip can point at a main trip (parent_trip_id): a smaller trip that
--    splits off from it or joins it (e.g. "Kerry getaway" before
--    "Ireland with the parents").
--  * Only one level: a linked trip can't have linked trips of its own.
--  * You can only link to a main trip you can see.
-- =====================================================================

alter table public.trips
  add column if not exists parent_trip_id uuid references public.trips(id) on delete set null;
create index if not exists trips_parent_idx on public.trips (parent_trip_id);

create or replace function public.guard_trip_parent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parent_trip_id is null
     or (tg_op = 'UPDATE' and new.parent_trip_id is not distinct from old.parent_trip_id) then
    return new;
  end if;
  if new.parent_trip_id = new.id then
    raise exception 'A trip can''t be linked to itself';
  end if;
  if exists (select 1 from public.trips p where p.id = new.parent_trip_id and p.parent_trip_id is not null) then
    raise exception 'Link to the main trip, not to another linked trip';
  end if;
  if tg_op = 'UPDATE' and exists (select 1 from public.trips c where c.parent_trip_id = new.id) then
    raise exception 'This trip already has linked trips, so it can''t be linked to another one';
  end if;
  if auth.uid() is not null and not public.can_view_trip(new.parent_trip_id) then
    raise exception 'You can only link to a trip you''re on';
  end if;
  return new;
end; $$;
drop trigger if exists trips_guard_parent on public.trips;
create trigger trips_guard_parent before insert or update on public.trips
  for each row execute function public.guard_trip_parent();

revoke execute on function public.guard_trip_parent() from public, anon, authenticated;
