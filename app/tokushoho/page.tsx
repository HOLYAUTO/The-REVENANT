import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/ui';
import { company } from '@/data/site';
import { yen } from '@/data/shop';
import { getOpenShop } from '@/lib/shop/server';

export const revalidate = 60;
export const metadata = {
  title: '特定商取引法に基づく表記',
  description: 'THE REVENANT オンラインショップの特定商取引法に基づく表記。',
  alternates: { canonical: '/tokushoho' },
};

export default async function Page() {
  const shop = await getOpenShop();
  if (!shop) notFound();
  const rows = [
    ['販売業者', company.legalName],
    ['販売責任者', shop.representative],
    ['所在地', shop.address],
    ['電話番号', shop.phone],
    ['メールアドレス', shop.email],
    ['販売価格', '各商品ページに税込価格で表示しています。'],
    [
      '商品代金以外の費用',
      `送料：全国一律${yen(shop.shipping_fee)}（税込）${shop.free_shipping_over != null ? `。商品合計${yen(shop.free_shipping_over)}以上で無料` : ''}`,
    ],
    ['支払方法', 'クレジットカード'],
    ['支払時期', 'ご注文時に決済されます。'],
    ['商品の引渡時期', shop.delivery_time],
    ['返品・交換', shop.return_policy],
  ];
  return (
    <main>
      <Breadcrumbs items={[{ name: '特定商取引法に基づく表記', path: '/tokushoho' }]} />
      <section className="section">
        <div className="container pricebook">
          <h1 className="text-3xl font-black md:text-4xl">特定商取引法に基づく表記</h1>
          <div className="pb-section">
            <table className="company-table">
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k}>
                    <th scope="row">{k}</th>
                    <td style={{ whiteSpace: 'pre-wrap' }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
