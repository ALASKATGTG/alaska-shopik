-- ALASKA STORE: customer loyalty points
-- Run once in Supabase SQL Editor.
create table if not exists public.customer_loyalty (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  lifetime_spend numeric(12,2) not null default 0 check (lifetime_spend >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  points_change integer not null,
  description text not null,
  created_at timestamptz not null default now()
);

alter table public.customer_loyalty enable row level security;
alter table public.loyalty_transactions enable row level security;

drop policy if exists "Customers can read own loyalty balance" on public.customer_loyalty;
create policy "Customers can read own loyalty balance"
on public.customer_loyalty for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Customers can read own loyalty history" on public.loyalty_transactions;
create policy "Customers can read own loyalty history"
on public.loyalty_transactions for select
to authenticated
using (auth.uid() = user_id);

grant select on public.customer_loyalty, public.loyalty_transactions to authenticated;
revoke insert, update, delete on public.customer_loyalty, public.loyalty_transactions from anon, authenticated;

create or replace function public.award_alaska_loyalty_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  earned_points integer;
  inserted_transaction uuid;
begin
  if new.status = 'Завершён'
     and old.status is distinct from new.status
     and new.user_id is not null then
    earned_points := greatest(1, round(new.total * 0.01)::integer);

    insert into public.loyalty_transactions (user_id, order_id, points_change, description)
    values (new.user_id, new.id, earned_points, 'Кэшбэк 1% за заказ ' || new.order_number)
    on conflict (order_id) do nothing
    returning id into inserted_transaction;

    if inserted_transaction is not null then
      insert into public.customer_loyalty (user_id, points, lifetime_spend, updated_at)
      values (new.user_id, earned_points, new.total, now())
      on conflict (user_id) do update
      set points = public.customer_loyalty.points + excluded.points,
          lifetime_spend = public.customer_loyalty.lifetime_spend + excluded.lifetime_spend,
          updated_at = now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists alaska_award_loyalty_points on public.orders;
create trigger alaska_award_loyalty_points
after update of status on public.orders
for each row
execute function public.award_alaska_loyalty_points();

revoke all on function public.award_alaska_loyalty_points() from public, anon, authenticated;
