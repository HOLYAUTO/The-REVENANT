import type Stripe from 'stripe';
import { getOrder, getSettings, missingEnv, serviceClient, stripeClient } from '@/lib/shop/server';
import { sendOrderMails } from '@/lib/shop/mail';

export const maxDuration = 30;

// 失敗時は例外にして500を返す（Stripeが自動で再送する）。
async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await serviceClient().rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as boolean;
}

async function paid(orderId: string, s: Stripe.Checkout.Session) {
  const ship = s.collected_information?.shipping_details;
  const a = ship?.address;
  const first = await rpc('mark_order_paid', {
    p_order: orderId,
    p_session: s.id,
    p_payment_intent: typeof s.payment_intent === 'string' ? s.payment_intent : (s.payment_intent?.id ?? null),
    p_email: s.customer_details?.email ?? null,
    p_name: ship?.name ?? s.customer_details?.name ?? null,
    p_phone: s.customer_details?.phone ?? null,
    p_postal_code: a?.postal_code ?? null,
    p_address: a ? [a.state, a.city, a.line1, a.line2].filter(Boolean).join(' ') : null,
  });
  if (!first) return;
  const [order, shop] = await Promise.all([getOrder(orderId), getSettings({ fresh: true })]);
  if (order && shop && (await sendOrderMails(order, shop))) {
    await serviceClient().from('orders').update({ mail_sent_at: new Date().toISOString() }).eq('id', orderId);
  }
}

export async function POST(request: Request) {
  if (missingEnv().length) return new Response('shop is not configured', { status: 503 });
  let event: Stripe.Event;
  try {
    event = await stripeClient().webhooks.constructEventAsync(
      await request.text(),
      request.headers.get('stripe-signature') ?? '',
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return new Response('invalid signature', { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const orderId = event.data.object.metadata?.order_id;
      if (orderId && event.data.object.payment_status === 'paid') await paid(orderId, event.data.object);
      break;
    }
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed': {
      const orderId = event.data.object.metadata?.order_id;
      if (orderId) await rpc('release_order', { p_order: orderId });
      break;
    }
    case 'charge.refunded': {
      // Stripe管理画面で全額返金したら注文も「返金済み」にする（在庫は手動で戻す）。
      const { refunded, payment_intent } = event.data.object;
      const pi = typeof payment_intent === 'string' ? payment_intent : payment_intent?.id;
      if (refunded && pi) {
        const { error } = await serviceClient().from('orders').update({ status: 'refunded' }).eq('stripe_payment_intent', pi);
        if (error) throw new Error(error.message);
      }
      break;
    }
  }
  return Response.json({ received: true });
}
