create table if not exists public.orders (
  id text primary key check (id ~ '^MJ-[A-Z0-9-]{10,64}$'),
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 120),
  email text not null check (
    char_length(email) <= 254
    and position('@' in email) > 1
  ),
  phone text not null check (char_length(btrim(phone)) between 7 and 40),
  delivery_address text not null check (char_length(btrim(delivery_address)) between 5 and 800),
  items jsonb not null check (
    jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) between 1 and 20
  ),
  currency text not null default 'INR' check (currency in ('INR', 'USD')),
  total numeric(10, 2) not null check (total >= 0),
  order_status text not null default 'request_received' check (
    order_status in ('request_received', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')
  ),
  estimated_delivery date,
  tracking_carrier text check (tracking_carrier is null or char_length(tracking_carrier) <= 120),
  tracking_number text check (tracking_number is null or char_length(tracking_number) <= 120),
  tracking_url text check (tracking_url is null or tracking_url ~* '^https://'),
  status_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.orders add column if not exists currency text;
alter table public.orders alter column currency set default 'INR';
alter table public.orders add column if not exists order_status text not null default 'request_received'
  check (order_status in ('request_received', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'));
alter table public.orders add column if not exists estimated_delivery date;
alter table public.orders add column if not exists tracking_carrier text
  check (tracking_carrier is null or char_length(tracking_carrier) <= 120);
alter table public.orders add column if not exists tracking_number text
  check (tracking_number is null or char_length(tracking_number) <= 120);
alter table public.orders add column if not exists tracking_url text
  check (tracking_url is null or tracking_url ~* '^https://');
alter table public.orders add column if not exists status_updated_at timestamptz not null default now();

create or replace function public.update_order_status_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.order_status is distinct from old.order_status
    or new.estimated_delivery is distinct from old.estimated_delivery
    or new.tracking_carrier is distinct from old.tracking_carrier
    or new.tracking_number is distinct from old.tracking_number
    or new.tracking_url is distinct from old.tracking_url then
    new.status_updated_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists orders_tracking_updated_at on public.orders;
create trigger orders_tracking_updated_at
  before update on public.orders
  for each row execute function public.update_order_status_updated_at();

create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(btrim(comment)) between 1 and 2000),
  name text check (name is null or char_length(name) <= 120),
  email text check (
    email is null
    or (
      char_length(email) <= 254
      and position('@' in email) > 1
    )
  ),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;
alter table public.customer_feedback enable row level security;

revoke all on table public.orders, public.customer_feedback from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant insert on table public.orders, public.customer_feedback to anon, authenticated;

drop policy if exists "Public can submit order requests" on public.orders;
create policy "Public can submit order requests"
  on public.orders
  for insert
  to anon, authenticated
  with check (
    order_status = 'request_received'
    and estimated_delivery is null
    and tracking_carrier is null
    and tracking_number is null
    and tracking_url is null
  );

drop policy if exists "Public can submit feedback" on public.customer_feedback;
create policy "Public can submit feedback"
  on public.customer_feedback
  for insert
  to anon, authenticated
  with check (true);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists customer_feedback_created_at_idx on public.customer_feedback (created_at desc);
