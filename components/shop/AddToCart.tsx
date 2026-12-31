'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MAX_QTY } from '@/data/shop';
import { addToCart } from './cart';

export function AddToCart({ id, stock }: { id: string; stock: number }) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  if (stock < 1) return <p className="shop-soldout">売り切れ</p>;
  return (
    <div>
      <div className="shop-buy">
        <label>
          数量
          <select value={qty} onChange={(e) => setQty(Number(e.target.value))}>
            {Array.from({ length: Math.min(stock, MAX_QTY) }, (_, i) => i + 1).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" type="button" onClick={() => { addToCart(id, qty); setAdded(true); }}>
          カートに入れる
        </button>
      </div>
      <p role="status" className="shop-added">
        {added && <>カートに入れました。<Link href="/shop/cart">カートを見る →</Link></>}
      </p>
    </div>
  );
}
