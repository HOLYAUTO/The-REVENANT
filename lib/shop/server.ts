import 'server-only';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { missingSettings, type OpenShop, type Order, type Product, type ShopSettings } from '@/data/shop';

// 決済・注文に必要な環境変数のうち、未設定のもの。
export function missingEnv(): string[] {
  return ['SUPABASE_SERVICE_ROLE_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'].filter((k) => !process.env[k]);
}

export function stripeClient() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!);
}
export const isLiveKey = () => /^[sr]k_live_/.test(process.env.STRIPE_SECRET_KEY ?? '');

// RLSを通らない管理者クライアント。サーバー内の注文処理だけで使う。
// revalidate を渡すとその秒数キャッシュし、渡さなければ毎回DBを読む。
export function serviceClient(revalidate?: number) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, ...(revalidate ? { next: { revalidate } } : { cache: 'no-store' as const }) }),
    },
  });
}

export async function getSettings({ fresh = false } = {}): Promise<ShopSettings | null> {
  const { data, error } = await serviceClient(fresh ? undefined : 60).from('shop_settings').select('*').maybeSingle();
  if (error) console.error('shop_settings', error.message);
  return data as ShopSettings | null;
}

// 開店中ならショップ設定を返す。準備中・設定不足なら null（公開ページは404、導線も出さない）。
// SHOP_PREVIEW=1 の環境（Vercelのプレビュー等）では「開店する」がオフでも表示する。
export async function getOpenShop(opts?: { fresh?: boolean }): Promise<OpenShop | null> {
  if (missingEnv().length || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const s = await getSettings(opts);
  if (!s || missingSettings(s).length) return null;
  if (!s.enabled && process.env.SHOP_PREVIEW !== '1') return null;
  return s as OpenShop;
}

const PRODUCT_COLS = 'id,slug,name,category,summary,description,price,stock,image_url';

export async function getProducts(): Promise<Product[]> {
  const { data, error } = await serviceClient(60)
    .from('products').select(PRODUCT_COLS).eq('published', true)
    .order('sort').order('created_at');
  if (error) throw new Error(`products: ${error.message}`);
  return data as Product[];
}

export async function getProduct(slug: string): Promise<Product | null> {
  const { data, error } = await serviceClient(60)
    .from('products').select(PRODUCT_COLS).eq('published', true).eq('slug', slug).maybeSingle();
  if (error) throw new Error(`products: ${error.message}`);
  return data as Product | null;
}

export async function getOrder(id: string): Promise<Order | null> {
  const { data, error } = await serviceClient().from('orders').select('*,order_items(*)').eq('id', id).maybeSingle();
  if (error) throw new Error(`orders: ${error.message}`);
  return data as Order | null;
}

// 決済待ちの注文を取り消し、在庫を戻す。
// 先にStripe側を失効させ、すでに支払い済みなら何もしない（false）。
export async function cancelPendingOrder(id: string): Promise<boolean> {
  const order = await getOrder(id);
  if (!order || order.status !== 'pending') return false;
  if (order.stripe_session_id) {
    const stripe = stripeClient();
    const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
    if (session.status === 'complete') return false;
    if (session.status === 'open') await stripe.checkout.sessions.expire(session.id);
  }
  const { data, error } = await serviceClient().rpc('release_order', { p_order: id });
  if (error) throw new Error(`release_order: ${error.message}`);
  return data === true;
}
