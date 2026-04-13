create extension if not exists pgcrypto;

create table if not exists public.stands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  theme_primary text,
  theme_secondary text,
  logo_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  stand_id uuid not null references public.stands(id) on delete cascade,
  name text not null,
  price numeric(12,2) not null default 0,
  category text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  stand_id uuid not null references public.stands(id) on delete restrict,
  order_number bigint generated always as identity,
  customer_name text,
  note text,
  total_amount numeric(12,2) not null default 0,
  status text not null default 'pending' check (status in ('pending', 'preparing', 'done')),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null default 0,
  quantity integer not null default 1 check (quantity > 0),
  line_total numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders for each row execute function public.set_updated_at();

create or replace view public.orders_with_items as
select
  o.id,
  o.stand_id,
  s.slug as stand_slug,
  s.name as stand_name,
  o.order_number,
  o.customer_name,
  o.note,
  o.total_amount,
  o.status,
  o.created_at,
  o.done_at,
  coalesce(
    json_agg(
      json_build_object(
        'id', oi.id,
        'product_id', oi.product_id,
        'product_name', oi.product_name,
        'unit_price', oi.unit_price,
        'quantity', oi.quantity,
        'line_total', oi.line_total
      ) order by oi.created_at asc
    ) filter (where oi.id is not null),
    '[]'::json
  ) as items
from public.orders o
join public.stands s on s.id = o.stand_id
left join public.order_items oi on oi.order_id = o.id
group by o.id, s.slug, s.name;

alter table public.stands enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "stands read for anon" on public.stands;
create policy "stands read for anon" on public.stands for select to anon using (true);

drop policy if exists "products all for anon" on public.products;
create policy "products all for anon" on public.products for all to anon using (true) with check (true);

drop policy if exists "orders select for anon" on public.orders;
create policy "orders select for anon" on public.orders for select to anon using (true);

drop policy if exists "orders insert for anon" on public.orders;
create policy "orders insert for anon" on public.orders for insert to anon with check (true);

drop policy if exists "orders update for anon" on public.orders;
create policy "orders update for anon" on public.orders for update to anon using (true) with check (true);

drop policy if exists "order_items select for anon" on public.order_items;
create policy "order_items select for anon" on public.order_items for select to anon using (true);

drop policy if exists "order_items insert for anon" on public.order_items;
create policy "order_items insert for anon" on public.order_items for insert to anon with check (true);

grant select on public.orders_with_items to anon;

delete from public.order_items;
delete from public.orders;
delete from public.products;
delete from public.stands;

insert into public.stands (name, slug, theme_primary, theme_secondary, logo_url)
values
  ('Fruit Stack', 'fruit-stack', '#a8c545', '#f40096', 'assets/fruit-stack-logo.svg'),
  ('Korea Hanina', 'korea-hanina', '#c40a16', '#f0dcc1', 'assets/korea-hanina-logo.svg');

insert into public.products (stand_id, name, price, category, description, is_active)
select id, 'Smoothie Mangue', 8000, 'Smoothie', 'Mangue fraîche', true from public.stands where slug = 'fruit-stack';
insert into public.products (stand_id, name, price, category, description, is_active)
select id, 'Smoothie Fraise', 9000, 'Smoothie', 'Fraise fraîche', true from public.stands where slug = 'fruit-stack';
insert into public.products (stand_id, name, price, category, description, is_active)
select id, 'Jus Ananas', 7000, 'Jus', 'Ananas pressé', true from public.stands where slug = 'fruit-stack';
insert into public.products (stand_id, name, price, category, description, is_active)
select id, 'Tteokbokki', 12000, 'Snack coréen', 'Portion classique', true from public.stands where slug = 'korea-hanina';
insert into public.products (stand_id, name, price, category, description, is_active)
select id, 'Kimbap', 10000, 'Snack coréen', 'Rouleau maison', true from public.stands where slug = 'korea-hanina';
insert into public.products (stand_id, name, price, category, description, is_active)
select id, 'Ramyeon', 15000, 'Plat chaud', 'Version épicée', true from public.stands where slug = 'korea-hanina';

update public.stands
set logo_url = 'assets/LOGO FRUIT STACK.jpg'
where slug = 'fruit-stack';

update public.stands
set logo_url = 'assets/LOGO KORE HANINA.png'
where slug = 'korea-hanina';