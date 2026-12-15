'use client';

import { Suspense } from 'react';
import '@/styles/reader.css';
import Lesson16Reader from '@/components/lesson16/Lesson16Reader';

export default function Lesson16Page() {
  return (
    <Suspense
      fallback={
        <main className="container">
          <p className="muted">加载经文…</p>
        </main>
      }
    >
      <Lesson16Reader />
    </Suspense>
  );
}