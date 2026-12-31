import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClearCart } from '@/components/shop/ClearCart';
import { orderNo, yen } from '@/data/shop';
import { getOrder, missingEnv, stripeClient } from '@/lib/shop/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'ご注文ありがとうございます', robots: { index: false } };

export default async function Thanks({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  if (!session_id || missingEnv().length) redirect('/shop');
  const session = await stripeClient().checkout.sessions.retrieve(session_id).catch(() => null);
  const orderId = session?.metadata?.order_id;
  if (session?.payment_status !== 'paid' || !orderId) redirect('/shop/cart');
  const order = await getOrder(orderId);
  return (
    <main>
      <ClearCart />
      <section className="section">
        <div className="container">
          <h1 className="text-3xl font-black md:text-4xl">ご注文ありがとうございます</h1>
          {order && (
            <p className="lead mt-6">
              ご注文番号：{orderNo(order.order_no)}
              <br />
              お支払い金額：{yen(order.total)}（税込）
            </p>
          )}
          <p className="lead mt-4">商品を発送するまで、今しばらくお待ちください。お問い合わせの際は、ご注文番号をお知らせください。</p>
          <Link className="btn btn-sub mt-6" href="/shop">ショップに戻る</Link>
        </div>
      </section>
    </main>
  );
}
