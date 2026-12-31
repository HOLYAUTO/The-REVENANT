'use client';

import { useSyncExternalStore } from 'react';
import { MAX_QTY } from '@/data/shop';

// カートはブラウザに保存する。持つのは商品IDと数量だけで、価格は常にサーバー側から取る。
export type CartItem = { id: string; qty: number };
const KEY = 'revenant-cart';
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let cache: CartItem[] = EMPTY;

function read(): CartItem[] {
  let next: string | null = null;
  try {
    next = localStorage.getItem(KEY);
  } catch {
    return cache; // ストレージが使えない環境では、このページ内だけで保持する
  }
  if (next === raw) return cache;
  raw = next;
  try {
    const parsed: unknown = JSON.parse(next ?? '[]');
    cache = Array.isArray(parsed)
      ? parsed.filter((i): i is CartItem => typeof i?.id === 'string' && Number.isInteger(i?.qty) && i.qty >= 1 && i.qty <= MAX_QTY)
      : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(items: CartItem[]) {
  cache = items;
  try {
    raw = JSON.stringify(items);
    localStorage.setItem(KEY, raw);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', l);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const clearCart = () => write(EMPTY);
export function setQty(id: string, qty: number) {
  const items = read();
  const next = Math.min(qty, MAX_QTY);
  if (next < 1) write(items.filter((i) => i.id !== id));
  else if (items.some((i) => i.id === id)) write(items.map((i) => (i.id === id ? { id, qty: next } : i)));
  else write([...items, { id, qty: next }]);
}
export function addToCart(id: string, qty: number) {
  setQty(id, (read().find((i) => i.id === id)?.qty ?? 0) + qty);
}
