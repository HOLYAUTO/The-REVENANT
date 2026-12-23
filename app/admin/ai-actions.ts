'use server';

import { createClient } from '@/lib/supabase/server';
import { isStoreId, type StoreId } from '@/data/blog-voice';
import {
  BlogAiError,
  findWarnings,
  generateDraft,
  generateHints,
  polishBody,
  type BlogMemo,
  type Draft,
  type Hints,
  type Polish,
} from '@/lib/blog-ai';

export type AiMode = 'hints' | 'draft' | 'polish';
export type AiInput = { mode: AiMode; storeId: string; memo: BlogMemo; body: string };
export type AiResult =
  | { ok: true; mode: 'hints'; data: Hints }
  | { ok: true; mode: 'draft'; data: Draft; warnings: string[] }
  | { ok: true; mode: 'polish'; data: Polish; warnings: string[] }
  | { ok: false; error: string };

type Db = Awaited<ReturnType<typeof createClient>>;

const MEMO_MAX = 1500;
const BODY_MAX = 8000;

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// 公開済み記事を文体の見本にする。人が書いた記事が増えるほど、言い回しがその店らしくなる。
async function loadSamples(db: Db, excludeBody = ''): Promise<string[]> {
  const { data } = await db
    .from('posts')
    .select('title,body')
    .eq('published', true)
    .order('published_at', { ascending: false })
    .limit(4);
  return (data ?? [])
    .filter((p) => String(p.body).trim() !== excludeBody)
    .map((p) => `${p.title}\n${String(p.body).replace(/\\n/g, '\n').slice(0, 1200)}`);
}

async function uniqueSlug(db: Db, slug: string): Promise<string> {
  const { data } = await db.from('posts').select('slug').like('slug', `${slug}%`);
  const used = new Set((data ?? []).map((r) => String(r.slug)));
  if (!used.has(slug)) return slug;
  let n = 2;
  while (used.has(`${slug}-${n}`)) n += 1;
  return `${slug}-${n}`;
}

export async function assistBlog(input: AiInput): Promise<AiResult> {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { ok: false, error: 'ログインの有効期限が切れました。別タブでログインし直してください。' };

  // 有料APIを呼ぶため、ログイン済みというだけでは通さず管理者に限定する。
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!admin) return { ok: false, error: 'AI機能の設定がまだです（ADMIN_EMAIL が未設定）。' };
  if (user.email?.toLowerCase() !== admin) return { ok: false, error: 'このアカウントではAI機能を使えません。' };

  if (!isStoreId(input?.storeId)) return { ok: false, error: '店舗を選んでください。' };
  const storeId: StoreId = input.storeId;

  try {
    if (input.mode === 'polish') {
      if (typeof input.body === 'string' && input.body.trim().length > BODY_MAX) {
        return { ok: false, error: `本文が長すぎます（${BODY_MAX}字まで）。` };
      }
      const body = text(input.body, BODY_MAX);
      if (!body) return { ok: false, error: '先に本文を書いてください。' };
      const data = await polishBody(storeId, body, await loadSamples(db, body));
      return { ok: true, mode: 'polish', data, warnings: findWarnings(data.body, body) };
    }

    const memo: BlogMemo = {
      car: text(input.memo?.car, MEMO_MAX),
      work: text(input.memo?.work, MEMO_MAX),
      concern: text(input.memo?.concern, MEMO_MAX),
      insight: text(input.memo?.insight, MEMO_MAX),
      result: text(input.memo?.result, MEMO_MAX),
    };
    if (!memo.work) return { ok: false, error: '「作業内容・書きたいこと」を入力してください。' };

    if (input.mode === 'hints') {
      return { ok: true, mode: 'hints', data: await generateHints(storeId, memo) };
    }
    if (input.mode === 'draft') {
      const draft = await generateDraft(storeId, memo, await loadSamples(db));
      const data = { ...draft, slug: await uniqueSlug(db, draft.slug) };
      const output = [...data.titles, data.excerpt, data.body].join('\n');
      return { ok: true, mode: 'draft', data, warnings: findWarnings(output, Object.values(memo).join('\n')) };
    }
    return { ok: false, error: '不明な操作です。' };
  } catch (e) {
    if (e instanceof BlogAiError) return { ok: false, error: e.message };
    console.error('[blog-ai]', e);
    return { ok: false, error: 'エラーが発生しました。もう一度お試しください。' };
  }
}
