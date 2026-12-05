-- ALASKA STORE: CRM + ALASKA VIP
-- Run once in Supabase SQL Editor.

alter table public.products
  add column if not exists premium_only boolean not null default false;

alter table public.promo_codes
  add column if not exists premium_only boolean not null default false;

create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text not null default '',
  discount_percent integer not null default 0 check (discount_percent between 0 and 100),
  is_blocked boolean not null default false,
  premium_until timestamptz,
  premium_cashback_percent numeric(5,2) not null default 5 check (premium_cashback_percent between 0 and 100),
  weekly_discount_percent numeric(5,2) not null default 10 check (weekly_discount_percent between 0 and 100),
  updated_at timestamptz not null default now()
);

alter table public.customer_profiles enable row level security;

drop policy if exists "Admin manages customer profiles" on public.customer_profiles;
create policy "Admin manages customer profiles"
on public.customer_profiles for all to authenticated
using (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid)
with check (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid);

drop policy if exists "Customers read own profile" on public.customer_profiles;
create policy "Customers read own profile"
on public.customer_profiles for select to authenticated
using (auth.uid() = user_id);

grant select, insert, update, delete on public.customer_profiles to authenticated;

-- Premium cashback: standard customers receive 1%; active VIP members receive
-- the percentage configured in customer_profiles. Unique order_id prevents duplicates.
create or replace function public.award_alaska_loyalty_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  earned_points integer;
  cashback_rate numeric(5,2) := 1;
  inserted_transaction uuid;
begin
  if new.status = 'Завершён'
     and old.status is distinct from new.status
     and new.user_id is not null then

    select case
      when cp.premium_until is not null
       and cp.premium_until > now()
       and cp.is_blocked = false
      then cp.premium_cashback_percent
      else 1
    end
    into cashback_rate
    from public.customer_profiles cp
    where cp.user_id = new.user_id;

    cashback_rate := coalesce(cashback_rate, 1);
    earned_points := greatest(1, round(new.total * cashback_rate / 100)::integer);

    insert into public.loyalty_transactions (user_id, order_id, points_change, description)
    values (
      new.user_id,
      new.id,
      earned_points,
      'Кэшбэк ' || cashback_rate || '% за заказ ' || new.order_number
    )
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

-- Server-side checks for VIP-only products, VIP-only promo codes and blocked accounts.
create or replace function public.enforce_alaska_vip_order_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  vip_active boolean := false;
  needs_vip boolean := false;
  account_blocked boolean := false;
begin
  if auth.uid() is not null then
    select
      (cp.premium_until is not null and cp.premium_until > now() and cp.is_blocked = false),
      coalesce(cp.is_blocked, false)
    into vip_active, account_blocked
    from public.customer_profiles cp
    where cp.user_id = auth.uid();
    vip_active := coalesce(vip_active, false);
    account_blocked := coalesce(account_blocked, false);
  end if;

  if account_blocked then
    raise exception 'Оформление заказов для этого аккаунта ограничено. Обратитесь в поддержку.';
  end if;

  select exists (
    select 1
    from jsonb_array_elements(coalesce(new.items, '[]'::jsonb)) as items(item)
    join public.products p on p.id::text = item->>'product_id'
    where p.premium_only = true
  ) into needs_vip;

  if needs_vip and not vip_active then
    raise exception 'Этот товар доступен только участникам ALASKA VIP.';
  end if;

  if new.promo_code is not null and not vip_active then
    if exists (
      select 1 from public.promo_codes pc
      where upper(pc.code) = upper(new.promo_code)
        and pc.premium_only = true
    ) then
      raise exception 'Этот промокод доступен только участникам ALASKA VIP.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists alaska_vip_order_access on public.orders;
create trigger alaska_vip_order_access
before insert on public.orders
for each row execute function public.enforce_alaska_vip_order_access();

revoke all on function public.enforce_alaska_vip_order_access() from public, anon, authenticated;
