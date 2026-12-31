'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { MAX_QTY } from '@/data/shop';
import { cancelPendingOrder, getOpenShop, getOrder, isLiveKey, serviceClient, stripeClient } from '@/lib/shop/server';
import { PENDING_COOKIE } from '@/lib/shop/pending';

const Items = z.array(z.object({ id: z.uuid(), qty: z.int().min(1).max(MAX_QTY) })).min(1).max(30);

const FAILED = '決済ページを開けませんでした。時間をおいてもう一度お試しください。';

function createError(message: string, detail?: string | null) {
  if (message.includes('OUT_OF_STOCK')) return `「${detail ?? '商品'}」の在庫が足りません。数量を減らしてください。`;
  if (message.includes('UNAVAILABLE')) return '販売を終了した商品が含まれています。カートから外してください。';
  return FAILED;
}

// 在庫を確保して注文を作り、Stripeの決済ページへ移動する。
// 金額はDBの価格から計算し、ブラウザから届いた金額は使わない。
export async function checkout(input: unknown): Promise<{ error: string }> {
  const parsed = Items.safeParse(input);
  if (!parsed.success) return { error: 'カートの内容を確認してください。' };
  const shop = await getOpenShop({ fresh: true });
  if (!shop) return { error: '現在オンラインショップは準備中です。' };

  const jar = await cookies();
  let url: string | null = null;
  let orderId: string | null = null;
  try {
    // 決済ページから戻ってやり直した場合は、前回確保した在庫を先に戻す。
    const previous = jar.get(PENDING_COOKIE)?.value;
    if (previous && z.uuid().safeParse(previous).success) {
      await cancelPendingOrder(previous).catch((e) => console.error('cancel previous order', e));
    }

    const db = serviceClient();
    const { data, error } = await db.rpc('create_order', { p_items: parsed.data, p_livemode: isLiveKey() });
    if (error) {
      console.error('create_order', error.message);
      return { error: createError(error.message, error.details) };
    }
    orderId = data as string;
    const order = (await getOrder(orderId))!;

    const h = await headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${host}`;
    const session = await stripeClient().checkout.sessions.create({
      mode: 'payment',
      locale: 'ja',
      // 後払い系（コンビニ等）は入金待ちの扱いが必要なため、まずはカードのみ。
      allowed_payment_method_types: ['card'],
      line_items: order.order_items.map((i) => ({
        quantity: i.quantity,
        price_data: { currency: 'jpy', unit_amount: i.unit_price, product_data: { name: i.name } },
      })),
      shipping_address_collection: { allowed_countries: ['JP'] },
      phone_number_collection: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            display_name: order.shipping_fee ? '全国一律' : '送料無料',
            fixed_amount: { amount: order.shipping_fee, currency: 'jpy' },
          },
        },
      ],
      custom_text: {
        submit: { message: `発送時期・返品条件は[特定商取引法に基づく表記](${origin}/tokushoho)をご確認ください。` },
      },
      metadata: { order_id: orderId },
      payment_intent_data: { metadata: { order_id: orderId } },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // Stripeの下限が30分。過ぎると在庫を戻す
      success_url: `${origin}/shop/thanks?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/shop/cancel`,
    });
    const saved = await db.from('orders').update({ stripe_session_id: session.id }).eq('id', orderId);
    if (saved.error) {
      await stripeClient().checkout.sessions.expire(session.id);
      throw new Error(saved.error.message);
    }
    jar.set(PENDING_COOKIE, orderId, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 3600, path: '/shop' });
    url = session.url;
  } catch (e) {
    console.error('checkout', e);
    if (orderId) await serviceClient().rpc('release_order', { p_order: orderId });
    return { error: FAILED };
  }
  if (!url) return { error: FAILED };
  redirect(url);
}
