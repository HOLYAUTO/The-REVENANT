// オンラインショップの共通定義（クライアント・サーバー両方で使う）。
export const MAX_QTY = 10; // 1商品あたりの上限（DBの create_order と同じ値）

export const CATEGORIES = [
  { value: 'wash', label: 'シャンプー・洗浄剤' },
  { value: 'cloth', label: 'クロス・スポンジ' },
  { value: 'coat', label: 'コーティング・保護剤' },
  { value: 'interior', label: '内装ケア' },
  { value: 'other', label: 'その他' },
];

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  summary: string | null;
  description: string;
  price: number;
  stock: number;
  image_url: string | null;
};

export type ShopSettings = {
  enabled: boolean;
  shipping_fee: number | null;
  free_shipping_over: number | null;
  representative: string;
  address: string;
  phone: string;
  email: string;
  delivery_time: string;
  return_policy: string;
};
// 必須項目がすべて埋まっている設定。
export type OpenShop = ShopSettings & { shipping_fee: number };

export const ORDER_STATUS: Record<string, string> = {
  pending: '決済待ち',
  paid: '発送待ち',
  shipped: '発送済み',
  cancelled: '取消',
  refunded: '返金済み',
};

export type Order = {
  id: string;
  order_no: number;
  status: string;
  livemode: boolean;
  subtotal: number;
  shipping_fee: number;
  total: number;
  email: string | null;
  name: string | null;
  phone: string | null;
  postal_code: string | null;
  address: string | null;
  stripe_session_id: string | null;
  carrier: string | null;
  tracking_no: string | null;
  mail_sent_at: string | null;
  created_at: string;
  order_items: { name: string; unit_price: number; quantity: number }[];
};

export const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
export const orderNo = (n: number) => `RV-${n}`;

export function shippingFor(shop: Pick<OpenShop, 'shipping_fee' | 'free_shipping_over'>, subtotal: number) {
  return shop.free_shipping_over != null && subtotal >= shop.free_shipping_over ? 0 : shop.shipping_fee;
}

// 開店に必要な設定のうち、まだ足りないもの。
export function missingSettings(s: ShopSettings): string[] {
  const missing: string[] = [];
  if (s.shipping_fee == null) missing.push('送料');
  if (!s.representative.trim()) missing.push('販売責任者');
  if (!s.address.trim()) missing.push('所在地');
  if (!s.phone.trim()) missing.push('電話番号');
  if (!s.email.trim()) missing.push('メールアドレス');
  if (!s.delivery_time.trim()) missing.push('発送時期');
  if (!s.return_policy.trim()) missing.push('返品・交換');
  return missing;
}
