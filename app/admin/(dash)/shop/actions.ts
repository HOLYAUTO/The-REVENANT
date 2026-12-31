'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { missingSettings, type Order, type ShopSettings } from '@/data/shop';
import { createClient } from '@/lib/supabase/server';
import { cancelPendingOrder, getOrder, getSettings, missingEnv } from '@/lib/shop/server';
import { sendShippedMail } from '@/lib/shop/mail';

const back = (path: string, key: 'ok' | 'error', message: string): never =>
  redirect(`${path}?${key}=${encodeURIComponent(message)}`);

export async function saveSettings(formData: FormData) {
  const text = (k: string) => String(formData.get(k) ?? '').trim();
  const int = (k: string) => (text(k) === '' ? null : Number(text(k)));
  const row: ShopSettings = {
    enabled: formData.get('enabled') === 'on',
    shipping_fee: int('shipping_fee'),
    free_shipping_over: int('free_shipping_over'),
    representative: text('representative'),
    address: text('address'),
    phone: text('phone'),
    email: text('email'),
    delivery_time: text('delivery_time'),
    return_policy: text('return_policy'),
  };
  // 足りない項目があっても入力内容は保存し、開店だけを見送る。
  const missing = [...missingSettings(row), ...missingEnv()];
  const blocked = row.enabled && missing.length > 0;
  if (blocked) row.enabled = false;

  // 権限はRLSで判定する。管理者以外は0件更新になる。
  const supabase = await createClient();
  const { data, error } = await supabase.from('shop_settings').update(row).eq('id', true).select('id');
  if (error || !data?.length) back('/admin/shop', 'error', `保存できませんでした：${error?.message ?? '権限がありません'}`);
  revalidatePath('/', 'layout');
  if (blocked) back('/admin/shop', 'error', `入力内容は保存しましたが、開店できません。未設定：${missing.join('、')}`);
  back('/admin/shop', 'ok', '保存しました。');
}

const ORDERS = '/admin/shop/orders';

export async function shipOrder(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('orders')
    .update({
      status: 'shipped',
      carrier: String(formData.get('carrier') ?? '').trim() || null,
      tracking_no: String(formData.get('tracking_no') ?? '').trim() || null,
      shipped_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'paid')
    .select('id');
  if (error || !data?.length) back(ORDERS, 'error', error?.message ?? '更新できませんでした。画面を開き直してください。');
  let mailed = false;
  if (!missingEnv().length) {
    const [order, shop] = await Promise.all([getOrder(id), getSettings({ fresh: true })]);
    mailed = Boolean(order && shop && (await sendShippedMail(order, shop)));
  }
  revalidatePath(ORDERS);
  back(ORDERS, 'ok', mailed ? '発送済みにし、お客様へメールを送りました。' : '発送済みにしました。メールは送られていないため、お客様へ直接ご連絡ください。');
}

export async function cancelOrder(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  // service_role を使う前に、ログイン中の人が注文を読める管理者かをRLSで確かめる。
  const supabase = await createClient();
  const { data } = await supabase.from('orders').select('id').eq('id', id).maybeSingle<Pick<Order, 'id'>>();
  if (!data || missingEnv().length) back(ORDERS, 'error', '取り消しできませんでした。');
  const done = await cancelPendingOrder(id).catch((e) => {
    console.error('cancelOrder', e);
    return false;
  });
  revalidatePath(ORDERS);
  back(ORDERS, done ? 'ok' : 'error', done ? '取り消して、在庫を戻しました。' : '取り消しできませんでした。すでに支払い済みの可能性があります。');
}
