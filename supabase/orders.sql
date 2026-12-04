-- ALASKA STORE: customer orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  phone text not null,
  city text not null,
  address text not null,
  comment text,
  items jsonb not null,
  total numeric(12,2) not null check (total > 0),
  status text not null default 'Новый',
  created_at timestamptz not null default now()
);

-- Link orders to the signed-in customer so only that customer can see them.
alter table public.orders add column if not exists user_id uuid references auth.users(id) on delete set null;

-- SQL privileges (RLS policies below still decide which rows are accessible)
grant usage on schema public to anon, authenticated;
grant insert on table public.orders to anon, authenticated;
grant select, update, delete on table public.orders to authenticated;

alter table public.orders enable row level security;

drop policy if exists "Public can submit orders" on public.orders;
create policy "Public can submit orders"
on public.orders for insert
to anon, authenticated
with check (
  (user_id is null or user_id = auth.uid())
  and status = 'Новый'
  and length(trim(customer_name)) > 0
  and length(trim(phone)) > 0
  and length(trim(city)) > 0
  and length(trim(address)) > 0
  and jsonb_typeof(items) = 'array'
  and jsonb_array_length(items) > 0
  and total > 0
);

drop policy if exists "Admin can read orders" on public.orders;
create policy "Admin can read orders"
on public.orders for select
to authenticated
using (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid);

drop policy if exists "Customers can read own orders" on public.orders;
create policy "Customers can read own orders"
on public.orders for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders"
on public.orders for update
to authenticated
using (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid)
with check (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid);

drop policy if exists "Admin can delete orders" on public.orders;
create policy "Admin can delete orders"
on public.orders for delete
to authenticated
using (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid);
