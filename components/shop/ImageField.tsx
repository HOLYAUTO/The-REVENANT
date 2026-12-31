'use client';

import { useState } from 'react';
import { browserClient } from '@/lib/supabase/client';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// 商品写真。選んだ時点でアップロードし、フォームにはURLだけを入れる。
export function ImageField({ name, initial }: { name: string; initial: string }) {
  const [url, setUrl] = useState(initial);
  const [message, setMessage] = useState('');

  async function upload(file: File) {
    const ext = EXT[file.type];
    if (!ext) return setMessage('JPEG・PNG・WebPの写真を選んでください。');
    if (file.size > 5 * 1024 * 1024) return setMessage('写真は5MBまでです。');
    setMessage('アップロード中…');
    const bucket = browserClient().storage.from('product-images');
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await bucket.upload(path, file, { contentType: file.type });
    if (error) return setMessage(`アップロードできませんでした：${error.message}`);
    setUrl(bucket.getPublicUrl(path).data.publicUrl);
    setMessage('写真を選びました。下の保存ボタンで確定します。');
  }

  return (
    <div>
      <input type="hidden" name={name} value={url} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 8, marginBottom: 6 }} />}
      <input
        type="file"
        aria-label="商品写真を選ぶ"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      {url && (
        <button className="admin-btn" type="button" onClick={() => { setUrl(''); setMessage('保存すると写真が外れます。'); }}>
          写真を外す
        </button>
      )}
      {message && <p className="admin-muted" role="status">{message}</p>}
    </div>
  );
}
