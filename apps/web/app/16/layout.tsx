import type { Metadata } from 'next';
import '@/styles/lesson16.css';
import { LESSON16_SUBTITLE, LESSON16_TITLE } from '@/lib/lesson16_corpus';

export const metadata: Metadata = {
  title: `${LESSON16_TITLE}：${LESSON16_SUBTITLE}`,
  description:
    '第16课经文阅读与讲解：新盟约的应许——新心、赦免与群体的恢复。',
};

export default function Lesson16Layout({ children }: { children: React.ReactNode }) {
  return children;
}