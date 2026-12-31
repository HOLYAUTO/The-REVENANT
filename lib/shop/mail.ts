import 'server-only';
import { orderNo, yen, type ShopSettings, type Order } from '@/data/shop';
import { site } from '@/data/site';

export const mailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.SHOP_MAIL_FROM);

async function send(to: string, subject: string, text: string, replyTo: string, key: string): Promise<boolean> {
  if (!mailConfigured()) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({ from: process.env.SHOP_MAIL_FROM, to: [to], subject, text, reply_to: replyTo }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error('mail', key, res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('mail', key, e);
    return false;
  }
}

const detail = (o: Order) =>
  [
    `ご注文番号：${orderNo(o.order_no)}`,
    '',
    ...o.order_items.map((i) => `・${i.name}　${yen(i.unit_price)} × ${i.quantity}`),
    '',
    `小計：${yen(o.subtotal)}`,
    `送料：${yen(o.shipping_fee)}`,
    `合計：${yen(o.total)}（税込）`,
    '',
    'お届け先',
    `〒${o.postal_code ?? ''} ${o.address ?? ''}`,
    `${o.name ?? ''} 様`,
  ].join('\n');

const foot = (shop: ShopSettings) => `\n\n----\n${site.name}\n${shop.email}\n${site.baseUrl}`;

export async function sendOrderMails(o: Order, shop: ShopSettings): Promise<boolean> {
  const test = o.livemode ? '' : '【テスト】';
  const [customer] = await Promise.all([
    o.email
      ? send(o.email, `${test}ご注文ありがとうございます（${orderNo(o.order_no)}）｜${site.name}`,
          `${o.name ?? ''} 様\n\nご注文ありがとうございます。以下の内容で承りました。\n\n${detail(o)}\n\n発送時期：${shop.delivery_time}\n発送が完了しましたら、あらためてご連絡します。${foot(shop)}`,
          shop.email, `order-${o.id}`)
      : false,
    send(shop.email, `${test}新しい注文 ${orderNo(o.order_no)}（${yen(o.total)}）`,
      `オンラインショップに注文が入りました。\n\n${detail(o)}\n電話：${o.phone ?? ''}\nメール：${o.email ?? ''}\n\n管理画面から発送状況を更新してください。\n${site.baseUrl}/admin/shop/orders`,
      shop.email, `notify-${o.id}`),
  ]);
  return customer;
}

export async function sendShippedMail(o: Order, shop: ShopSettings): Promise<boolean> {
  if (!o.email) return false;
  const tracking = o.tracking_no ? `\n配送会社：${o.carrier ?? ''}\nお問い合わせ番号：${o.tracking_no}\n` : '';
  return send(o.email, `${o.livemode ? '' : '【テスト】'}商品を発送しました（${orderNo(o.order_no)}）｜${site.name}`,
    `${o.name ?? ''} 様\n\nご注文の商品を発送しました。到着まで今しばらくお待ちください。\n${tracking}\n${detail(o)}${foot(shop)}`,
    shop.email, `shipped-${o.id}`);
}
