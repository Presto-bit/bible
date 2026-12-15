'use client';

import { Suspense } from 'react';
import Lesson16Deck from '@/components/lesson16/Lesson16Deck';

export default function Lesson16PptPage() {
  return (
    <Suspense
      fallback={
        <main className="container">
          <p className="muted">加载讲义…</p>
        </main>
      }
    >
      <Lesson16Deck />
    </Suspense>
  );
}