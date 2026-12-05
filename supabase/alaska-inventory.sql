-- ALASKA STORE: INVENTORY BY SIZE AND COLOR
-- Run once in Supabase SQL Editor. Existing products remain unlimited until stock tracking is enabled.

alter table public.products
  add column if not exists stock_tracking boolean not null default false,
  add column if not exists stock jsonb not null default '{}'::jsonb;

create or replace function public.alaska_reserve_inventory_for_order()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  item jsonb;
  stock_key text;
  requested integer;
  available integer;
  tracked boolean;
  current_stock jsonb;
begin
  for item in select value from jsonb_array_elements(coalesce(new.items, '[]'::jsonb))
  loop
    select coalesce(p.stock_tracking, false), coalesce(p.stock, '{}'::jsonb)
      into tracked, current_stock
    from public.products p where p.id::text = item->>'product_id' for update;
    if coalesce(tracked, false) then
      stock_key := coalesce(item->>'size', '') || '|||' || coalesce(item->>'color', '');
      requested := greatest(1, coalesce((item->>'quantity')::integer, 1));
      available := coalesce((current_stock->>stock_key)::integer, 0);
      if available < requested then
        raise exception 'Недостаточно остатка: % / %. Доступно: % шт.', item->>'size', item->>'color', available;
      end if;
      update public.products p set stock = jsonb_set(coalesce(p.stock, '{}'::jsonb), array[stock_key], to_jsonb(available-requested), true)
      where p.id::text = item->>'product_id';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists alaska_reserve_inventory_before_order on public.orders;
create trigger alaska_reserve_inventory_before_order before insert on public.orders
for each row execute function public.alaska_reserve_inventory_for_order();

create or replace function public.alaska_restore_inventory_on_cancel()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  item jsonb;
  stock_key text;
  returned integer;
  available integer;
  tracked boolean;
begin
  if new.status = 'Отменён' and old.status is distinct from new.status then
    for item in select value from jsonb_array_elements(coalesce(new.items, '[]'::jsonb))
    loop
      stock_key := coalesce(item->>'size','') || '|||' || coalesce(item->>'color','');
      select coalesce(p.stock_tracking, false), coalesce((p.stock->>stock_key)::integer,0)
        into tracked, available
      from public.products p where p.id::text = item->>'product_id' for update;
      if coalesce(tracked,false) then
        returned := greatest(1, coalesce((item->>'quantity')::integer,1));
        update public.products p set stock = jsonb_set(coalesce(p.stock,'{}'::jsonb), array[stock_key], to_jsonb(available+returned), true)
        where p.id::text = item->>'product_id';
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists alaska_restore_inventory_after_cancel on public.orders;
create trigger alaska_restore_inventory_after_cancel after update of status on public.orders
for each row execute function public.alaska_restore_inventory_on_cancel();

revoke all on function public.alaska_reserve_inventory_for_order() from public, anon, authenticated;
revoke all on function public.alaska_restore_inventory_on_cancel() from public, anon, authenticated;
