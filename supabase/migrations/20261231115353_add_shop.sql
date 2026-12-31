-- オンラインショップ（カー用品）。商品・ショップ設定・注文・注文明細。
-- 注文の作成と確定はサーバー（service_role）からRPCだけで行い、
-- 在庫の引き当て・戻しを1トランザクションにまとめる。

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]*$'),
  name text not null check (name <> ''),
  category text not null default 'other',
  summary text,
  description text not null default '',
  price integer not null check (price >= 50),          -- 税込・円（Stripeの下限が50円）
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  sort integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- 1行だけの設定テーブル。
create table public.shop_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  shipping_fee integer check (shipping_fee >= 0),      -- 全国一律・税込
  free_shipping_over integer check (free_shipping_over > 0),
  representative text not null default '',             -- 販売責任者
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  delivery_time text not null default '',              -- 商品の引渡時期
  return_policy text not null default '',
  updated_at timestamptz not null default now()
);
create trigger shop_settings_updated_at before update on public.shop_settings
  for each row execute function public.set_updated_at();
insert into public.shop_settings (id) values (true);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity (start with 1001) unique,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'shipped', 'cancelled', 'refunded')),
  livemode boolean not null default false,             -- false = Stripeテスト環境の注文
  subtotal integer not null,
  shipping_fee integer not null,
  total integer not null,
  email text,
  name text,
  phone text,
  postal_code text,
  address text,
  stripe_session_id text unique,
  stripe_payment_intent text unique,
  carrier text,
  tracking_no text,
  mail_sent_at timestamptz,                            -- 注文確認メール
  paid_at timestamptz,
  shipped_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_created_at_idx on public.orders (created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  name text not null,                                  -- 注文時点の商品名・単価を残す
  unit_price integer not null,
  quantity integer not null check (quantity between 1 and 10)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

-- 権限 ---------------------------------------------------------------
alter table public.products enable row level security;
alter table public.shop_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.products, public.shop_settings, public.orders, public.order_items from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, update on public.shop_settings to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant update (status, carrier, tracking_no, shipped_at) on public.orders to authenticated;
grant all on public.products, public.shop_settings, public.orders, public.order_items to service_role;

create policy "public read published products" on public.products
  for select to anon, authenticated using (published = true);
create policy "admin all products" on public.products
  for all to authenticated
  using ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com')
  with check ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');
create policy "admin read shop_settings" on public.shop_settings
  for select to authenticated using ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');
create policy "admin update shop_settings" on public.shop_settings
  for update to authenticated
  using ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com')
  with check ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');
create policy "admin read orders" on public.orders
  for select to authenticated using ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');
create policy "admin update orders" on public.orders
  for update to authenticated
  using ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com')
  with check ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');
create policy "admin read order_items" on public.order_items
  for select to authenticated using ((select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');

-- 注文処理 -----------------------------------------------------------
-- 在庫を引き当てて「決済待ち」の注文を作る。p_items: [{"id": uuid, "qty": int}]
create function public.create_order(p_items jsonb, p_livemode boolean)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_order uuid;
  v_subtotal integer := 0;
  v_shipping integer;
  v_free integer;
  v_item record;
  v_product public.products;
begin
  select shipping_fee, free_shipping_over into v_shipping, v_free from public.shop_settings;
  if v_shipping is null then raise exception 'SHOP_CLOSED'; end if;

  insert into public.orders (livemode, subtotal, shipping_fee, total)
  values (p_livemode, 0, 0, 0) returning id into v_order;

  -- id順にロックして、同時注文どうしのデッドロックを防ぐ。
  for v_item in
    select (e ->> 'id')::uuid as id, sum((e ->> 'qty')::integer)::integer as qty
    from jsonb_array_elements(p_items) e group by 1 order by 1
  loop
    if v_item.qty is null or v_item.qty not between 1 and 10 then raise exception 'BAD_QUANTITY'; end if;
    select * into v_product from public.products where id = v_item.id and published for update;
    if not found then raise exception 'UNAVAILABLE'; end if;
    if v_product.stock < v_item.qty then
      raise exception 'OUT_OF_STOCK' using detail = v_product.name;
    end if;
    update public.products set stock = stock - v_item.qty where id = v_item.id;
    insert into public.order_items (order_id, product_id, name, unit_price, quantity)
    values (v_order, v_item.id, v_product.name, v_product.price, v_item.qty);
    v_subtotal := v_subtotal + v_product.price * v_item.qty;
  end loop;

  if v_subtotal = 0 then raise exception 'EMPTY'; end if;
  if v_free is not null and v_subtotal >= v_free then v_shipping := 0; end if;
  update public.orders
  set subtotal = v_subtotal, shipping_fee = v_shipping, total = v_subtotal + v_shipping
  where id = v_order;
  return v_order;
end $$;

-- 決済待ちの注文を取り消して在庫を戻す。何度呼ばれても在庫は1回しか戻らない。
create function public.release_order(p_order uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.orders set status = 'cancelled' where id = p_order and status = 'pending';
  if not found then return false; end if;
  update public.products p set stock = p.stock + i.quantity
  from public.order_items i where i.order_id = p_order and i.product_id = p.id;
  return true;
end $$;

-- 決済完了。初回だけ true を返す（Webhookの重複配信対策）。
create function public.mark_order_paid(
  p_order uuid, p_session text, p_payment_intent text, p_email text, p_name text,
  p_phone text, p_postal_code text, p_address text
) returns boolean language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  select status into v_status from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_status not in ('pending', 'cancelled') then return false; end if;
  -- 取消後に入金された場合も注文として残し、在庫をもう一度引く。
  if v_status = 'cancelled' then
    update public.products p set stock = greatest(p.stock - i.quantity, 0)
    from public.order_items i where i.order_id = p_order and i.product_id = p.id;
  end if;
  update public.orders set
    status = 'paid', paid_at = now(), stripe_session_id = p_session,
    stripe_payment_intent = p_payment_intent, email = p_email, name = p_name,
    phone = p_phone, postal_code = p_postal_code, address = p_address
  where id = p_order;
  return true;
end $$;

revoke execute on function public.create_order(jsonb, boolean) from public, anon, authenticated;
revoke execute on function public.release_order(uuid) from public, anon, authenticated;
revoke execute on function public.mark_order_paid(uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, boolean) to service_role;
grant execute on function public.release_order(uuid) to service_role;
grant execute on function public.mark_order_paid(uuid, text, text, text, text, text, text, text) to service_role;

-- 商品写真 -----------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
create policy "admin upload product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select auth.jwt() ->> 'email') = 'revenant-admin@holy-auto.com');
