-- ALASKA STORE: customer club, restock requests and customer experience
-- Run once in Supabase SQL Editor.

create table if not exists public.restock_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  product_name text not null,
  size text not null default '',
  color text not null default '',
  email text not null default '',
  status text not null default 'waiting' check (status in ('waiting','contacted','fulfilled','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists restock_requests_one_waiting_variant
on public.restock_requests(user_id, product_id, size, color)
where status = 'waiting';

alter table public.restock_requests enable row level security;

drop policy if exists "Customers manage own restock requests" on public.restock_requests;
create policy "Customers manage own restock requests"
on public.restock_requests for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Customers create own restock requests" on public.restock_requests;
create policy "Customers create own restock requests"
on public.restock_requests for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Admin manages restock requests" on public.restock_requests;
create policy "Admin manages restock requests"
on public.restock_requests for all to authenticated
using (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid)
with check (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid);

grant select, insert, update, delete on public.restock_requests to authenticated;

create index if not exists loyalty_transactions_user_created_idx
on public.loyalty_transactions(user_id, created_at desc);


-- Customers can view only their own bonus balance and transaction history.
alter table public.customer_loyalty enable row level security;
drop policy if exists "Customers read own loyalty balance" on public.customer_loyalty;
create policy "Customers read own loyalty balance"
on public.customer_loyalty for select to authenticated
using (auth.uid() = user_id);
grant select on public.customer_loyalty to authenticated;

alter table public.loyalty_transactions enable row level security;
drop policy if exists "Customers read own loyalty transactions" on public.loyalty_transactions;
create policy "Customers read own loyalty transactions"
on public.loyalty_transactions for select to authenticated
using (auth.uid() = user_id);
grant select on public.loyalty_transactions to authenticated;
