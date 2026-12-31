import Link from 'next/link';
import { missingSettings, type ShopSettings } from '@/data/shop';
import { createClient } from '@/lib/supabase/server';
import { isLiveKey, missingEnv } from '@/lib/shop/server';
import { mailConfigured } from '@/lib/shop/mail';
import { saveSettings } from './actions';

export const dynamic = 'force-dynamic';

export default async function ShopAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data, error: loadError } = await supabase.from('shop_settings').select('*').maybeSingle();
  const s = data as ShopSettings | null;
  const env = missingEnv();
  const todo = [...(s ? missingSettings(s) : []), ...env];

  const field = (name: keyof ShopSettings, label: string, help = '', type = 'text') => (
    <div className="admin-field">
      <label htmlFor={name}>
        {label}
        {help && <span className="help">{help}</span>}
      </label>
      <input id={name} name={name} type={type} min={type === 'number' ? 0 : undefined} defaultValue={String(s?.[name] ?? '')} />
    </div>
  );
  const area = (name: keyof ShopSettings, label: string, help: string) => (
    <div className="admin-field">
      <label htmlFor={name}>{label}<span className="help">{help}</span></label>
      <textarea id={name} name={name} defaultValue={String(s?.[name] ?? '')} />
    </div>
  );

  return (
    <div className="admin-wrap">
      <Link className="admin-back" href="/admin">← コンテンツ管理へ</Link>
      <h1>ショップ設定</h1>
      <p className="admin-muted">ここに入力した内容は「特定商取引法に基づく表記」とカートに表示されます。</p>
      {ok && <div className="admin-flash admin-flash-ok">{ok}</div>}
      {error && <div className="admin-flash admin-flash-err">{error}</div>}
      {loadError && <div className="admin-flash admin-flash-err">読み込みエラー：{loadError.message}</div>}

      {s && (
        <>
          <div className="admin-row">
            <strong>現在：{s.enabled && !todo.length ? '開店中' : '準備中（お客様には表示されません）'}</strong>
            <ul style={{ margin: '.6rem 0 0', paddingLeft: '1.2rem', listStyle: 'disc' }}>
              <li>未設定の項目：{todo.length ? todo.join('、') : 'なし'}</li>
              <li>決済：{env.includes('STRIPE_SECRET_KEY') ? '未接続' : isLiveKey() ? '本番' : 'テスト（実際の請求は発生しません）'}</li>
              <li>自動メール：{mailConfigured() ? '送信する' : '未設定（注文は管理画面で確認し、お客様への連絡は手動になります）'}</li>
            </ul>
          </div>
          <form action={saveSettings} className="admin-row">
            <div className="admin-grid2">
              {field('shipping_fee', '送料（全国一律・税込・円）', '無料にする場合は0', 'number')}
              {field('free_shipping_over', '送料無料になる金額（円）', '空なら設定しない', 'number')}
              {field('representative', '販売責任者', '代表者または通販の責任者の氏名')}
              {field('address', '所在地')}
              {field('phone', '電話番号')}
              {field('email', 'メールアドレス', '注文の通知もここに届きます', 'email')}
            </div>
            {area('delivery_time', '発送時期', '例: ご注文から3営業日以内に発送します。')}
            {area('return_policy', '返品・交換', '期限、送料をどちらが負担するか、お客様都合の返品の可否を書いてください')}
            <div className="admin-field">
              <label className="admin-check">
                <input type="checkbox" name="enabled" defaultChecked={s.enabled} />
                開店する
              </label>
            </div>
            <div className="admin-actions">
              <button className="admin-btn admin-btn-primary" type="submit">保存する</button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
