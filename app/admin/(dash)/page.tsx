import Link from 'next/link';
import { TABLES, type TableKey } from '@/data/admin-schema';

export const dynamic = 'force-dynamic';

export default function AdminHome() {
  const keys = Object.keys(TABLES) as TableKey[];
  return (
    <div className="admin-wrap">
      <h1>コンテンツ管理</h1>
      <p className="admin-muted">編集したい項目を選んでください。変更は数十秒でサイトに反映されます。</p>
      <div className="admin-cards">
        <Link className="admin-card" href="/admin/shop/orders">
          <strong>注文（オンラインショップ）</strong>
          <span>注文の確認と発送状況の更新。</span>
        </Link>
        <Link className="admin-card" href="/admin/shop">
          <strong>ショップ設定</strong>
          <span>開店・閉店、送料、特定商取引法に基づく表記。</span>
        </Link>
        {keys.map((k) => (
          <Link key={k} className="admin-card" href={`/admin/${k}`}>
            <strong>{TABLES[k].label}</strong>
            <span>{TABLES[k].description}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
