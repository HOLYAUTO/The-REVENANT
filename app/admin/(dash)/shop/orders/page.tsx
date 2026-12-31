import Link from 'next/link';
import { ORDER_STATUS, orderNo, yen, type Order } from '@/data/shop';
import { createClient } from '@/lib/supabase/server';
import { cancelOrder, shipOrder } from '../actions';

export const dynamic = 'force-dynamic';

const jst = (d: string) => new Date(d).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', dateStyle: 'medium', timeStyle: 'short' });
const LIMIT = 100;

export default async function Orders({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; status?: string }> }) {
  const { ok, error, status } = await searchParams;
  const current = status && status in ORDER_STATUS ? status : 'paid';
  const supabase = await createClient();
  const { data, error: loadError } = await supabase
    .from('orders')
    .select('*,order_items(*)')
    .eq('status', current)
    .order('created_at', { ascending: current === 'paid' })
    .limit(LIMIT);
  const orders = (data as Order[] | null) ?? [];

  return (
    <div className="admin-wrap">
      <Link className="admin-back" href="/admin">← コンテンツ管理へ</Link>
      <h1>注文</h1>
      <p className="admin-muted">返金はStripeの管理画面で行ってください。全額返金すると、ここにも自動で反映されます（在庫は手動で戻してください）。</p>
      {ok && <div className="admin-flash admin-flash-ok">{ok}</div>}
      {error && <div className="admin-flash admin-flash-err">{error}</div>}
      {loadError && <div className="admin-flash admin-flash-err">読み込みエラー：{loadError.message}</div>}

      <div role="navigation" className="admin-actions" style={{ flexWrap: 'wrap' }} aria-label="注文の状態">
        {Object.entries(ORDER_STATUS).map(([k, label]) => (
          <Link key={k} href={`/admin/shop/orders?status=${k}`} aria-current={k === current ? 'page' : undefined}
            style={k === current ? { color: '#fff' } : undefined}
            className={`admin-btn${k === current ? ' admin-btn-primary' : ''}`}>
            {label}
          </Link>
        ))}
      </div>

      {!orders.length && <p className="admin-muted">「{ORDER_STATUS[current]}」の注文はありません。</p>}
      {orders.length === LIMIT && <p className="admin-muted">{LIMIT}件まで表示しています。</p>}
      {orders.map((o) => (
        <div className="admin-row" key={o.id}>
          <div className="admin-row-head">
            <strong>{!o.livemode && '【テスト】'}{orderNo(o.order_no)}　{yen(o.total)}</strong>
            <span className="admin-muted">{jst(o.created_at)}</span>
          </div>
          <ul>
            {o.order_items.map((i, n) => <li key={n}>{i.name}　{yen(i.unit_price)} × {i.quantity}</li>)}
          </ul>
          <p className="admin-muted">小計 {yen(o.subtotal)}／送料 {yen(o.shipping_fee)}</p>
          {o.name && (
            <p style={{ marginTop: '.5rem' }}>
              〒{o.postal_code} {o.address}
              <br />
              {o.name} 様　{o.phone}　{o.email}
            </p>
          )}
          {o.status === 'paid' && !o.mail_sent_at && <p className="admin-muted">注文確認メールは送られていません。</p>}
          {o.status === 'shipped' && <p className="admin-muted">{o.carrier} {o.tracking_no}</p>}
          {o.status === 'paid' && (
            <form action={shipOrder}>
              <input type="hidden" name="id" value={o.id} />
              <div className="admin-grid2">
                <div className="admin-field"><label>配送会社<input name="carrier" /></label></div>
                <div className="admin-field"><label>お問い合わせ番号<input name="tracking_no" /></label></div>
              </div>
              <div className="admin-actions"><button className="admin-btn admin-btn-primary" type="submit">発送済みにする</button></div>
            </form>
          )}
          {o.status === 'pending' && (
            <form action={cancelOrder}>
              <input type="hidden" name="id" value={o.id} />
              <button className="admin-btn admin-btn-danger" type="submit">取り消して在庫を戻す</button>
              <p className="admin-muted">通常は約30分で自動的に取り消されます。</p>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
