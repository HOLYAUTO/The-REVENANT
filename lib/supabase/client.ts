import { createBrowserClient } from '@supabase/ssr';

// 管理画面のブラウザ側クライアント（商品写真のアップロード用）。
export const browserClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
