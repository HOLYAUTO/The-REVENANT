'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

// ヘッダーのメニュー。<details> のまま開閉し、開いている間に
// ページ（または TOP のパノラマ・パネル等の内側要素）がスクロールされたら畳む。
// メニュー自身の中での操作は対象外。リンクを押したときも閉じる。
export function MenuDrawer({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    if (!el) return;
    const startY = window.scrollY;
    const close = () => {
      el.open = false;
    };
    const outside = (e: Event) => !(e.target instanceof Node && el.contains(e.target));
    const onScroll = (e: Event) => {
      if (!outside(e)) return;
      // ページ全体のスクロールは数px程度の揺れ（iOSのアドレスバー等）を無視する
      if (e.target === document && Math.abs(window.scrollY - startY) < 8) return;
      close();
    };
    const onIntent = (e: Event) => {
      if (outside(e)) close();
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('wheel', onIntent, { passive: true });
    document.addEventListener('touchmove', onIntent, { passive: true });
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('wheel', onIntent);
      document.removeEventListener('touchmove', onIntent);
    };
  }, [open]);

  return (
    <details
      ref={ref}
      className="menu-drawer"
      onToggle={(e) => setOpen(e.currentTarget.open)}
      // ヘッダーはページ遷移後も残るため、リンクを押したら閉じておく
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest('nav a')) e.currentTarget.open = false;
      }}
    >
      <summary aria-label="メニューを開く">
        <span>MENU</span>
        <span className="menu-bars" aria-hidden="true"><i /><i /><i /></span>
      </summary>
      {children}
    </details>
  );
}
