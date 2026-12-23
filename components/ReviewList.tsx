import type { Review } from '@/data/content';

// 口コミカード一覧。店舗ページ・店舗別口コミページ・お客様の声ページで共用。
export function ReviewList({ reviews, columns = 1 }: { reviews: Review[]; columns?: 1 | 2 }) {
  return (
    <div className={`mt-6 grid gap-5 ${columns === 2 ? 'md:grid-cols-2' : ''}`}>
      {reviews.map((r, i) => (
        <blockquote className="card p-6" key={i}>
          <p className="font-bold" aria-label={`評価 ${r.rating} / 5`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</p>
          <p className="lead mt-2">{r.text}</p>
          {/* グローバルCSSが footer 要素を青帯にするため、p 要素で表示する */}
          <p className="mt-3 text-sm text-ivory/70">{r.author}{r.source === 'google' ? '（Googleの口コミ）' : ''}・{r.date}</p>
        </blockquote>
      ))}
    </div>
  );
}

// 平均評価と星ごとの件数。口コミが0件のときは何も出さない（評価を創作しない）。
export function ReviewSummary({ reviews }: { reviews: Review[] }) {
  if (!reviews.length) return null;
  const count = reviews.length;
  const average = reviews.reduce((s, r) => s + r.rating, 0) / count;
  const rounded = Math.round(average);
  return (
    <div className="card mt-6 grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center">
      <div>
        <p className="text-5xl font-black">{average.toFixed(1)}</p>
        <p className="mt-1 font-bold" aria-label={`平均評価 ${average.toFixed(1)} / 5`}>{'★'.repeat(rounded)}{'☆'.repeat(5 - rounded)}</p>
        <p className="mt-1 text-sm text-ivory/70">{count}件の口コミ</p>
      </div>
      <ul className="grid gap-2" aria-label="評価の内訳">
        {[5, 4, 3, 2, 1].map((star) => {
          const n = reviews.filter((r) => r.rating === star).length;
          return (
            <li className="flex items-center gap-3 text-sm" key={star}>
              <span className="w-10 shrink-0 font-bold">★{star}</span>
              <span
                className="block h-3 flex-1 overflow-hidden"
                style={{ border: '2px solid var(--rev-ink)', borderRadius: 999, background: 'var(--rev-white)' }}
                aria-hidden="true"
              >
                <span className="block h-full" style={{ width: `${(n / count) * 100}%`, background: 'var(--rev-red)' }} />
              </span>
              <span className="w-10 shrink-0 text-right">{n}件</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
