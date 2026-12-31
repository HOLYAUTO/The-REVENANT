'use client';

import Link from 'next/link';
import { useCart } from './cart';

export function CartLink() {
  const count = useCart().reduce((n, i) => n + i.qty, 0);
  return (
    <Link className="btn btn-sub shop-cart-link" href="/shop/cart">
      カートを見る（{count}）
    </Link>
  );
}
