import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Breadcrumbs, CTA } from '@/components/ui';
import { ReviewList, ReviewSummary } from '@/components/ReviewList';
import { site, storeSeo, stores } from '@/data/site';
import { getReviews } from '@/data/content';

export const revalidate = 60;

export function generateStaticParams() {
  return stores.map((store) => ({ store: store.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ store: string }> }): Promise<Metadata> {
  const { store: storeId } = await params;
  const store = stores.find((item) => item.id === storeId);
  if (!store) return {};
  const title = `${store.name}の口コミ・評判`;
  const description = `${site.name} ${store.name}（${store.area}）に寄せられたカーコーティング・車磨きの口コミ。確認できた口コミのみを掲載しています。`;
  const path = `${store.slug}/reviews`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title}｜${site.name}`,
      description,
      url: site.baseUrl + path,
      type: 'website',
      locale: 'ja_JP',
    },
  };
}

export default async function StoreReviewsPage({ params }: { params: Promise<{ store: string }> }) {
  const { store: storeId } = await params;
  const store = stores.find((item) => item.id === storeId);
  if (!store) notFound();

  const seo = storeSeo[store.id];
  const reviews = await getReviews(store.id);
  const otherStores = stores.filter((s) => s.id !== store.id);

  // 構造化データ（AggregateRating / Review）は店舗ページの AutoRepair ノードに
  // 集約しているため、ここではパンくずのみ出力して重複を避ける。
  return (
    <main>
      <Breadcrumbs items={[{ name: store.name, path: store.slug }, { name: '口コミ', path: `${store.slug}/reviews` }]} />
      <section className="section">
        <div className="container">
          <p className="eyebrow">{store.area} reviews</p>
          <h1 className="mt-3 text-4xl font-black">{store.name}の口コミ・評判</h1>
          <p className="lead mt-5 max-w-3xl">
            {site.name} {store.name}をご利用いただいたお客様の声です。確認できた口コミのみを掲載し、内容の創作や編集は行いません。
          </p>

          <ReviewSummary reviews={reviews} />

          <section className="mt-10" aria-labelledby="store-review-list-title">
            <h2 id="store-review-list-title" className="text-2xl font-bold">お客様の口コミ</h2>
            {reviews.length ? (
              <ReviewList reviews={reviews} columns={2} />
            ) : (
              <p className="lead mt-3">{store.name}の口コミは掲載準備中です。確認できたものから順次掲載します。</p>
            )}
          </section>

          {seo.googleReviewUrl && (
            <section className="card mt-10 p-6" aria-labelledby="store-review-google-title">
              <h2 id="store-review-google-title" className="text-xl font-bold">Googleの口コミ</h2>
              <p className="lead mt-2">Googleマップ上の口コミもあわせてご覧いただけます。ご利用後の感想もお待ちしています。</p>
              <div className="mt-4">
                <a className="footer-link" href={seo.googleReviewUrl} target="_blank" rel="noopener noreferrer">{store.name}のGoogle口コミを見る・書く →</a>
              </div>
            </section>
          )}

          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            <Link className="footer-link" href={store.slug}>{store.name}の店舗情報へ →</Link>
            {otherStores.map((s) => (
              <Link className="footer-link" href={`${s.slug}/reviews`} key={s.id}>{s.name}の口コミを見る →</Link>
            ))}
            <Link className="footer-link" href="/voices">お客様の声（全店舗）→</Link>
          </div>
        </div>
      </section>
      <CTA title={`${store.name}へ写真で相談する`} />
    </main>
  );
}
