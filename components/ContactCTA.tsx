'use client';

import { usePathname } from 'next/navigation';
import { site, stores } from '@/data/site';
import { telHref } from '@/lib/tel';

type Store = (typeof stores)[number];


export function LineIcon({ className = 'cta-ico' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

export function PhoneIcon({ className = 'cta-ico' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

// 今見ている店舗ページの店舗（それ以外のページでは undefined）
function useCurrentStore(): Store | undefined {
  const pathname = usePathname() || '';
  return stores.find((s) => pathname === s.slug || pathname.startsWith(`${s.slug}/`));
}

// 画面下に常に出す相談バー（スマホ）。PCではヘッダーの「LINEで相談」が同じ役割。
// 店舗ページではその店舗へ直接電話、それ以外では日立店／鉾田店を選んで電話。
// site.showPhone が false の間は電話ボタンを出さない。
export function StickyCTA() {
  const pathname = usePathname() || '';
  const store = useCurrentStore();
  if (pathname.startsWith('/admin')) return null;
  return (
    <div className="cta-bar" role="region" aria-label="ご相談">
      <a className="cta-bar-line" href={site.lineUrl} target="_blank" rel="noopener noreferrer">
        <LineIcon />
        <span>
          <small>写真を送るだけ</small>LINEで相談
        </span>
      </a>
      {!site.showPhone ? null : store ? (
        <a className="cta-bar-tel" href={telHref(store.phone)} aria-label={`${store.name}に電話する（${store.phone}）`}>
          <PhoneIcon />
          <span>電話</span>
        </a>
      ) : (
        <details className="cta-bar-tel-menu">
          <summary className="cta-bar-tel" aria-label="電話する店舗を選ぶ">
            <PhoneIcon />
            <span>電話</span>
          </summary>
          <div className="cta-bar-tel-list">
            {stores.map((s) => (
              <a key={s.id} href={telHref(s.phone)}>
                <b>{s.name}</b>
                <span>{s.phone}</span>
                <small>{s.hours}</small>
              </a>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

// 相談の主ボタン群（LINE＝主、電話＝店舗別）
export function ContactActions({ store, compact = false }: { store?: Store; compact?: boolean }) {
  const phoneStores = store ? [store] : stores;
  const showPhone = site.showPhone;
  return (
    <div className={`contact-actions${compact ? ' is-compact' : ''}`}>
      <a className="btn btn-line" href={site.lineUrl} target="_blank" rel="noopener noreferrer">
        <LineIcon />
        LINEで写真を送って相談する
      </a>
      {showPhone && (
      <div className="contact-actions-tel">
        {phoneStores.map((s) => (
          <a key={s.id} className="btn btn-sub" href={telHref(s.phone)}>
            <PhoneIcon />
            {store ? `電話する（${s.phone}）` : `${s.name}に電話`}
          </a>
        ))}
      </div>
      )}
      {showPhone && !compact && (
        <p className="contact-actions-note">
          電話受付 {phoneStores.map((s) => `${store ? '' : `${s.name} `}${s.hours}`).join('／')}（{phoneStores[0].closed}）
        </p>
      )}
    </div>
  );
}
