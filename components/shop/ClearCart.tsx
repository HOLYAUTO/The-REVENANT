'use client';

import { useEffect } from 'react';
import { clearCart } from './cart';

export function ClearCart() {
  useEffect(() => clearCart(), []);
  return null;
}
