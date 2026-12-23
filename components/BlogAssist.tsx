'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { assistBlog, type AiMode, type AiResult } from '@/app/admin/ai-actions';
import { PLACEHOLDER_OPEN, STORE_VOICE, isStoreId, type StoreId } from '@/data/blog-voice';

const EMPTY = { car: '', work: '', concern: '', insight: '', result: '' };
type MemoKey = keyof typeof EMPTY;

const MEMO_FIELDS: { key: MemoKey; label: string; placeholder: string; multi?: boolean }[] = [
  { key: 'car', label: '車種・年式・色', placeholder: '例：アルファード 2019年式 黒' },
  { key: 'work', label: '作業内容・書きたいこと（必須）', placeholder: '例：スタンダードポリッシュ、セラミックコート', multi: true },
  { key: 'concern', label: 'お客様のお悩み・普段の使い方', placeholder: '例：洗車傷が気になる。青空駐車で通勤に毎日使用', multi: true },
  { key: 'insight', label: '現場で気づいたこと・こだわったこと', placeholder: '例：ボンネットだけ水シミが深かったので、磨きを一段階変えた', multi: true },
  { key: 'result', label: '仕上がり・お客様の反応', placeholder: '例：引き取りのとき「色が濃くなったみたい」と言っていただいた', multi: true },
];

const BUSY_LABEL: Record<AiMode, string> = {
  hints: '質問を考えています…',
  draft: '下書きを作っています…',
  polish: '言い回しを整えています…',
};

type Control = HTMLInputElement | HTMLTextAreaElement;

// ブログ入力フォームの中に置く補助パネル。結果は確認してから、押した項目だけフォームに入る。
export function BlogAssist({ initialStore, isNew }: { initialStore: string; isNew: boolean }) {
  const root = useRef<HTMLDetailsElement>(null);
  const [store, setStore] = useState<StoreId>(isStoreId(initialStore) ? initialStore : 'hitachi');
  const [memo, setMemo] = useState(EMPTY);
  const [busy, setBusy] = useState<AiMode | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);
  const [undo, setUndo] = useState<{ name: string; label: string; value: string } | null>(null);
  const [note, setNote] = useState('');

  const form = () => root.current?.closest('form') ?? null;
  const control = (name: string) => (form()?.elements.namedItem(name) as Control | null) ?? null;

  useEffect(() => {
    const el = root.current?.closest('form');
    if (!el) return;
    const onChange = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLSelectElement && t.name === 'store_id' && isStoreId(t.value)) {
        setStore(t.value);
        setResult(null); // 別店舗の切り口で作った結果を取り違えないように消す
      }
    };
    // 目印が残ったままの公開を防ぐ。非公開での保存はできる。
    const onSubmit = (e: SubmitEvent) => {
      const published = el.elements.namedItem('published') as HTMLInputElement | null;
      const left = ['title', 'excerpt', 'body'].some((n) =>
        (el.elements.namedItem(n) as Control | null)?.value.includes(PLACEHOLDER_OPEN),
      );
      if (published?.checked && left) {
        e.preventDefault();
        e.stopPropagation();
        window.alert(`「${PLACEHOLDER_OPEN}…】」が残っています。書き足すか消してから公開してください。\n途中で保存するときは「公開する」のチェックを外してください。`);
      }
    };
    el.addEventListener('change', onChange);
    el.addEventListener('submit', onSubmit, true);
    return () => {
      el.removeEventListener('change', onChange);
      el.removeEventListener('submit', onSubmit, true);
    };
  }, []);

  async function run(mode: AiMode) {
    setBusy(mode);
    setResult(null);
    setNote('');
    try {
      setResult(await assistBlog({ mode, storeId: store, memo, body: control('body')?.value ?? '' }));
    } catch {
      setResult({ ok: false, error: '通信エラーが発生しました。もう一度お試しください。' });
    } finally {
      setBusy(null);
    }
  }

  function apply(name: string, label: string, value: string) {
    const el = control(name);
    if (!el) return;
    setUndo({ name, label, value: el.value });
    el.value = value;
    let msg = `${label}に入れました。`;
    const published = control('published') as HTMLInputElement | null;
    if (isNew && name === 'body' && published?.checked) {
      published.checked = false;
      msg += '読み直してから公開できるよう、「公開する」を外しました。';
    }
    setNote(msg);
  }

  function restore() {
    if (!undo) return;
    const el = control(undo.name);
    if (el) el.value = undo.value;
    setNote(`${undo.label}を元に戻しました。`);
    setUndo(null);
  }

  // 補助欄でEnterを押しても記事が保存されないようにする（変換確定のEnterは対象外）。
  function blockEnter(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.preventDefault();
  }

  const voice = STORE_VOICE[store];

  return (
    <details className="ai-assist" ref={root}>
      <summary>AI文章サポート（任意）</summary>
      <p className="admin-muted">
        {voice.name}の切り口：<strong>{voice.angle}</strong>。言い回しは2店舗共通のルールでそろえます。
        お客様の氏名やナンバーは入力しないでください。
      </p>

      {MEMO_FIELDS.map((f) => (
        <div className="admin-field" key={f.key}>
          <label>
            {f.label}
            {f.multi ? (
              <textarea
                className="ai-memo"
                value={memo[f.key]}
                placeholder={f.placeholder}
                maxLength={1500}
                onChange={(e) => setMemo({ ...memo, [f.key]: e.target.value })}
              />
            ) : (
              <input
                type="text"
                value={memo[f.key]}
                placeholder={f.placeholder}
                maxLength={1500}
                onKeyDown={blockEnter}
                onChange={(e) => setMemo({ ...memo, [f.key]: e.target.value })}
              />
            )}
          </label>
        </div>
      ))}

      <div className="admin-actions ai-actions">
        <button className="admin-btn admin-btn-primary" type="button" disabled={busy !== null} onClick={() => run('hints')}>
          書くヒントをもらう
        </button>
        <button className="admin-btn" type="button" disabled={busy !== null} onClick={() => run('draft')}>
          下書きを作る
        </button>
        <button className="admin-btn" type="button" disabled={busy !== null} onClick={() => run('polish')}>
          書いた本文を整える
        </button>
      </div>

      <div aria-live="polite">
        {busy && <p className="admin-muted">{BUSY_LABEL[busy]}（最大1分ほど）</p>}
        {result && !result.ok && <div className="admin-flash admin-flash-err">{result.error}</div>}
        {note && (
          <div className="admin-flash admin-flash-ok ai-note">
            {note}
            {undo && <button className="admin-btn" type="button" onClick={restore}>元に戻す</button>}
          </div>
        )}
      </div>

      {result?.ok && 'warnings' in result && result.warnings.length > 0 && (
        <ul className="admin-flash ai-warn">
          {result.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}

      {result?.ok && result.mode === 'hints' && (
        <div className="ai-result">
          <h3>思い出してみてください</h3>
          <ul>{result.data.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
          <h3>書く順番の例</h3>
          <ol>{result.data.outline.map((o, i) => <li key={i}>{o}</li>)}</ol>
        </div>
      )}

      {result?.ok && result.mode === 'draft' && (
        <div className="ai-result">
          <h3>タイトル案</h3>
          {result.data.titles.map((t, i) => (
            <Suggestion key={i} text={t} onApply={() => apply('title', 'タイトル', t)} />
          ))}
          <h3>本文</h3>
          <Suggestion text={result.data.body} onApply={() => apply('body', '本文', result.data.body)} />
          <h3>抜粋</h3>
          <Suggestion text={result.data.excerpt} onApply={() => apply('excerpt', '抜粋', result.data.excerpt)} />
          {isNew && (
            <>
              <h3>スラッグ（URL）</h3>
              <Suggestion text={result.data.slug} onApply={() => apply('slug', 'スラッグ', result.data.slug)} />
            </>
          )}
        </div>
      )}

      {result?.ok && result.mode === 'polish' && (
        <div className="ai-result">
          <h3>変更点</h3>
          {result.data.changes.length ? (
            <ul>{result.data.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
          ) : (
            <p>直すところはありませんでした。</p>
          )}
          <h3>整えた本文</h3>
          <Suggestion text={result.data.body} onApply={() => apply('body', '本文', result.data.body)} />
        </div>
      )}
    </details>
  );
}

function Suggestion({ text, onApply }: { text: string; onApply: () => void }) {
  return (
    <div className="ai-suggestion">
      <p>{text}</p>
      <button className="admin-btn" type="button" onClick={onApply}>この内容を入れる</button>
    </div>
  );
}
