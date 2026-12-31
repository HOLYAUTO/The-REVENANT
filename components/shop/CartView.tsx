'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { MAX_QTY, shippingFor, yen, type OpenShop, type Product } from '@/data/shop';
import { checkout } from '@/app/shop/actions';
import { setQty, useCart } from './cart';

type Shop = Pick<OpenShop, 'shipping_fee' | 'free_shipping_over' | 'delivery_time' | 'return_policy'>;

export function CartView({ products, shop }: { products: Product[]; shop: Shop }) {
  const cart = useCart();
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  const lines = cart.map((i) => ({ ...i, product: products.find((p) => p.id === i.id) }));
  const ok = lines.length > 0 && lines.every((l) => l.product);
  const subtotal = lines.reduce((n, l) => n + (l.product?.price ?? 0) * l.qty, 0);
  const shipping = shippingFor(shop, subtotal);

  if (!lines.length) {
    return (
      <div className="mt-6">
        <p className="lead">カートに商品はありません。</p>
        <Link className="btn btn-sub mt-6" href="/shop">商品を見る</Link>
      </div>
    );
  }

  return (
    <div className="shop-cart">
      <ul className="shop-lines">
        {lines.map(({ id, qty, product }) => (
          <li key={id}>
            <div className="shop-line-name">
              {product ? <Link href={`/shop/${product.slug}`}>{product.name}</Link> : <span>販売を終了した商品です</span>}
              {product && <small>{yen(product.price)}（税込）</small>}
            </div>
            {product && (
              <select aria-label={`${product.name}の数量`} value={qty} disabled={pending} onChange={(e) => setQty(id, Number(e.target.value))}>
                {Array.from({ length: MAX_QTY }, (_, i) => i + 1).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            )}
            <b>{product && yen(product.price * qty)}</b>
            <button type="button" disabled={pending} aria-label={`${product?.name ?? '商品'}を削除`} onClick={() => setQty(id, 0)}>削除</button>
          </li>
        ))}
      </ul>

      <div className="shop-summary">
        <dl>
          <div><dt>小計</dt><dd>{yen(subtotal)}</dd></div>
          <div><dt>送料（全国一律）</dt><dd>{shipping ? yen(shipping) : '無料'}</dd></div>
          <div className="is-total"><dt>合計（税込）</dt><dd>{yen(subtotal + shipping)}</dd></div>
        </dl>
        {shop.free_shipping_over != null && shipping > 0 && (
          <p className="shop-free">あと{yen(shop.free_shipping_over - subtotal)}で送料無料になります。</p>
        )}
        <dl className="shop-terms">
          <div><dt>お支払い</dt><dd>クレジットカード（ご注文時に決済）</dd></div>
          <div><dt>発送時期</dt><dd>{shop.delivery_time}</dd></div>
          <div><dt>返品・交換</dt><dd>{shop.return_policy}</dd></div>
        </dl>
        <p className="shop-legal"><Link href="/tokushoho">特定商取引法に基づく表記</Link></p>
        <p role="alert" className="shop-error">{error}</p>
        <button
          className="btn btn-primary"
          type="button"
          disabled={!ok || pending}
          onClick={() =>
            start(async () => {
              setError('');
              const result = await checkout(cart);
              if (result?.error) setError(result.error);
            })
          }
        >
          {pending ? '決済ページを開いています…' : 'お届け先・お支払いへ進む'}
        </button>
      </div>
    </div>
  );
}
