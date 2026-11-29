-- Caden's Cards: orders database for Supabase.
-- Paste this whole file into Supabase > SQL Editor and press Run. Safe to run more than once.

create table if not exists public.orders (
  id             text primary key,
  created_at     timestamptz not null default now(),
  status         text not null default 'Paid' check (status in ('Paid','Packing','Shipped','Delivered','Cancelled')),
  tracking       text not null default '',
  history        jsonb not null default '[]',
  items          jsonb not null,
  subtotal       numeric(10,2) not null,
  shipping       numeric(10,2) not null,
  total          numeric(10,2) not null,
  payment        text,
  customer_name  text,
  customer_email text
);

-- People allowed to use the admin dashboard.
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.orders enable row level security;
alter table public.admins enable row level security;   -- no policies: nobody can read or edit it from the website

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Only admins can list, change or delete orders. Customers never touch the table directly.
drop policy if exists "admins read orders"   on public.orders;
drop policy if exists "admins update orders" on public.orders;
drop policy if exists "admins delete orders" on public.orders;
create policy "admins read orders"   on public.orders for select to authenticated using (public.is_admin());
create policy "admins update orders" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete orders" on public.orders for delete to authenticated using (public.is_admin());

-- What a customer sees when tracking: no name, no email.
create or replace function public.order_public(o public.orders) returns jsonb
language sql immutable as $$
  select jsonb_build_object('id', o.id, 'created_at', o.created_at, 'status', o.status, 'tracking', o.tracking,
                            'history', o.history, 'items', o.items, 'shipping', o.shipping, 'total', o.total);
$$;

-- Checkout calls this. The order number is made here, on the server.
create or replace function public.create_order(p_items jsonb, p_subtotal numeric, p_shipping numeric, p_total numeric,
                                               p_payment text, p_name text, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  abc   text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_id  text;
  v_row public.orders;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then
    raise exception 'invalid items';
  end if;
  if p_total is null or p_total < 0 or p_total > 100000 then
    raise exception 'invalid total';
  end if;
  loop
    select 'CC-' || string_agg(substr(abc, 1 + floor(random() * length(abc))::int, 1), '') into v_id from generate_series(1, 6);
    exit when not exists (select 1 from public.orders where id = v_id);
  end loop;
  insert into public.orders (id, items, subtotal, shipping, total, payment, customer_name, customer_email, history)
  values (v_id, p_items, p_subtotal, p_shipping, p_total, left(p_payment, 120), left(p_name, 120), left(p_email, 200),
          jsonb_build_array(jsonb_build_object('status', 'Paid', 'at', now())))
  returning * into v_row;
  return public.order_public(v_row);
end $$;

-- The tracking page calls this with an order number.
create or replace function public.get_order(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.order_public(o) from public.orders o where o.id = upper(trim(p_id));
$$;

-- Every status change is added to the order's timeline automatically.
create or replace function public.orders_track_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    new.history := old.history || jsonb_build_object('status', new.status, 'at', now());
  end if;
  return new;
end $$;
drop trigger if exists orders_status on public.orders;
create trigger orders_status before update on public.orders for each row execute function public.orders_track_status();

revoke all on function public.create_order(jsonb, numeric, numeric, numeric, text, text, text) from public;
revoke all on function public.get_order(text) from public;
revoke all on function public.order_public(public.orders) from public;
grant execute on function public.create_order(jsonb, numeric, numeric, numeric, text, text, text) to anon, authenticated;
grant execute on function public.get_order(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;

-- AFTER creating Caden's login under Authentication > Users, run this once with his email:
--   insert into public.admins select id from auth.users where email = 'PUT-CADENS-EMAIL-HERE';
