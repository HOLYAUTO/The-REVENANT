import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumbs, JsonLd } from '@/components/ui';
import { AddToCart } from '@/components/shop/AddToCart';
import { CartLink } from '@/components/shop/CartLink';
import { ProductPhoto } from '@/components/shop/ProductPhoto';
import { yen } from '@/data/shop';
import { site } from '@/data/site';
import { getOpenShop, getProduct } from '@/lib/shop/server';

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

async function load(params: Props['params']) {
  const shop = await getOpenShop();
  const product = shop && (await getProduct((await params).slug));
  return shop && product ? { shop, product } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(params);
  if (!found) return {};
  const { product } = found;
  return {
    title: product.name,
    description: product.summary ?? product.description.slice(0, 110),
    alternates: { canonical: `/shop/${product.slug}` },
    ...(product.image_url ? { openGraph: { images: [product.image_url] } } : {}),
  };
}

export default async function ProductPage({ params }: Props) {
  const found = await load(params);
  if (!found) notFound();
  const { shop, product } = found;
  return (
    <main>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.summary ?? product.description,
          ...(product.image_url ? { image: product.image_url } : {}),
          offers: {
            '@type': 'Offer',
            url: `${site.baseUrl}/shop/${product.slug}`,
            price: product.price,
            priceCurrency: 'JPY',
            availability: `https://schema.org/${product.stock > 0 ? 'InStock' : 'OutOfStock'}`,
          },
        }}
      />
      <Breadcrumbs items={[{ name: 'オンラインショップ', path: '/shop' }, { name: product.name, path: `/shop/${product.slug}` }]} />
      <section className="section">
        <div className="container"><div className="shop-detail">
          <ProductPhoto src={product.image_url} alt={product.name} />
          <div>
            <h1 className="text-3xl font-black">{product.name}</h1>
            <p className="shop-price">{yen(product.price)}<small>（税込・送料別）</small></p>
            {product.stock > 0 && product.stock <= 5 && <p className="font-bold">残り{product.stock}点</p>}
            <AddToCart id={product.id} stock={product.stock} />
            <p className="shop-desc">{product.description}</p>
            <p className="mt-6">発送時期：{shop.delivery_time}</p>
            <div className="mt-6"><CartLink /></div>
          </div>
        </div></div>
      </section>
    </main>
  );
}
