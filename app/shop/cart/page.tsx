import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/ui';
import { CartView } from '@/components/shop/CartView';
import { getOpenShop, getProducts } from '@/lib/shop/server';

export const revalidate = 60;
export const metadata = { title: 'カート', robots: { index: false } };

export default async function CartPage() {
  const shop = await getOpenShop();
  if (!shop) notFound();
  const { shipping_fee, free_shipping_over, delivery_time, return_policy } = shop;
  return (
    <main>
      <Breadcrumbs items={[{ name: 'オンラインショップ', path: '/shop' }, { name: 'カート', path: '/shop/cart' }]} />
      <section className="section">
        <div className="container">
          <h1 className="text-4xl font-black">カート</h1>
          <CartView products={await getProducts()} shop={{ shipping_fee, free_shipping_over, delivery_time, return_policy }} />
        </div>
      </section>
    </main>
  );
}
