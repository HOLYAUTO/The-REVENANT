import { NextResponse, type NextRequest } from 'next/server';
import { cancelPendingOrder } from '@/lib/shop/server';
import { PENDING_COOKIE } from '@/lib/shop/pending';

// Stripeの決済ページで「戻る」を押したときの戻り先。確保した在庫を戻してカートへ。
export async function GET(request: NextRequest) {
  const id = request.cookies.get(PENDING_COOKIE)?.value;
  if (id) await cancelPendingOrder(id).catch((e) => console.error('cancel order', e));
  const res = new NextResponse(null, { status: 303, headers: { Location: '/shop/cart' } });
  res.cookies.set(PENDING_COOKIE, '', { path: '/shop', maxAge: 0 });
  return res;
}
