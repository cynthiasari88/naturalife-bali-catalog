-- Saved carts: what a customer is about to buy, recorded automatically while the shop admin prepares an order.
-- Written only by the submit-store-order function (service role); read and deleted by the store admin.
create table if not exists public.store_saved_carts (
  id uuid primary key,
  member_uid uuid not null,
  status text not null default 'open' check (status in ('open','ordered')),
  order_number text,
  customer_name text not null default '',
  phone text not null default '',
  address text not null default '',
  items jsonb not null default '[]'::jsonb,
  subtotal bigint not null default 0,
  discounts_enabled boolean not null default true,
  discount_percent integer not null default 0,
  discount bigint not null default 0,
  courier text not null default '',
  delivery_custom boolean not null default false,
  delivery_fee bigint,
  shipping_discount bigint not null default 0,
  total bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists store_saved_carts_updated_idx on public.store_saved_carts (updated_at desc);
alter table public.store_saved_carts enable row level security;
revoke all on public.store_saved_carts from anon, authenticated;
grant select, delete on public.store_saved_carts to authenticated;
grant all on public.store_saved_carts to service_role;
drop policy if exists store_saved_carts_admin_read on public.store_saved_carts;
create policy store_saved_carts_admin_read on public.store_saved_carts
  for select to authenticated using ((select public.is_store_admin()));
drop policy if exists store_saved_carts_admin_delete on public.store_saved_carts;
create policy store_saved_carts_admin_delete on public.store_saved_carts
  for delete to authenticated using ((select public.is_store_admin()));
