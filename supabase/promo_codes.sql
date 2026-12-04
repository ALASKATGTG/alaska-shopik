-- ALASKA STORE: promo codes
create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_order numeric(12,2) not null default 0 check (min_order >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  usage_count integer not null default 0 check (usage_count >= 0),
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists promo_codes_code_active_idx
  on public.promo_codes (code, active);

alter table public.orders
  add column if not exists promo_code text,
  add column if not exists discount_amount numeric(12,2) not null default 0;

alter table public.promo_codes enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.promo_codes to anon, authenticated;
grant insert, update, delete on public.promo_codes to authenticated;

drop policy if exists "Customers can view active promo codes" on public.promo_codes;
create policy "Customers can view active promo codes"
on public.promo_codes for select
to anon, authenticated
using (active = true);

drop policy if exists "Admin can manage promo codes" on public.promo_codes;
create policy "Admin can manage promo codes"
on public.promo_codes for all
to authenticated
using (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid)
with check (auth.uid() = '6fdb13ff-41ae-4737-a109-357b7f38c993'::uuid);

-- A customer can only increment usage for a currently valid active code.
create or replace function public.increment_promo_usage(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.promo_codes
  set usage_count = usage_count + 1
  where code = upper(trim(p_code))
    and active = true
    and (expires_at is null or expires_at > now())
    and (max_uses is null or usage_count < max_uses);
$$;

revoke all on function public.increment_promo_usage(text) from public;
grant execute on function public.increment_promo_usage(text) to anon, authenticated;
