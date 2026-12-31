import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/ui';
import { CartLink } from '@/components/shop/CartLink';
import { ProductPhoto } from '@/components/shop/ProductPhoto';
import { CATEGORIES, yen } from '@/data/shop';
import { getOpenShop, getProducts } from '@/lib/shop/server';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'オンラインショップ',
  description: 'カーコーティング専門店 THE REVENANT のオンラインショップ。洗車・お手入れ用のカー用品をお届けします。',
  alternates: { canonical: '/shop' },
};

export default async function ShopIndex() {
  const shop = await getOpenShop();
  if (!shop) notFound();
  const products = await getProducts();
  const groups = CATEGORIES.map((c) => ({ ...c, items: products.filter((p) => p.category === c.value) })).filter((g) => g.items.length);
  return (
    <main>
      <Breadcrumbs items={[{ name: 'オンラインショップ', path: '/shop' }]} />
      <section className="section">
        <div className="container">
          <div className="shop-head">
            <h1 className="text-4xl font-black">オンラインショップ</h1>
            <CartLink />
          </div>
          <p className="lead mt-4">
            送料は全国一律{yen(shop.shipping_fee)}
            {shop.free_shipping_over != null && `、${yen(shop.free_shipping_over)}以上のお買い上げで送料無料`}です。
          </p>
          {groups.map((g) => (
            <div key={g.value} className="mt-10">
              <h2 className="text-2xl font-black">{g.label}</h2>
              <ul className="shop-grid">
                {g.items.map((p) => (
                  <li key={p.id}>
                    <Link href={`/shop/${p.slug}`} className="shop-item">
                      <ProductPhoto src={p.image_url} alt="" />
                      <h3>{p.name}</h3>
                      {p.summary && <p>{p.summary}</p>}
                      <b>{yen(p.price)}<small>（税込）</small></b>
                      {p.stock < 1 && <span className="shop-soldout">売り切れ</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {!groups.length && <p className="lead mt-6">商品は準備中です。</p>}
        </div>
      </section>
    </main>
  );
}
