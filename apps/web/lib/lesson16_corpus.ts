/** 第16课课前阅读章节（左右滑仅在此列表内切换）。 */

export type Lesson16Ref = { bookId: string; chapter: number };

export const LESSON16_TITLE = '第16课 · 新盟约的应许';
export const LESSON16_SUBTITLE = '新心、赦免与群体的恢复';

export const LESSON16_READING_HINT =
  '耶利米书 31–33 章；以西结书 36–37 章；以赛亚书 42、49、54–55 章';

export const LESSON16_CHAPTERS: Lesson16Ref[] = [
  { bookId: 'JER', chapter: 31 },
  { bookId: 'JER', chapter: 32 },
  { bookId: 'JER', chapter: 33 },
  { bookId: 'EZK', chapter: 36 },
  { bookId: 'EZK', chapter: 37 },
  { bookId: 'ISA', chapter: 42 },
  { bookId: 'ISA', chapter: 49 },
  { bookId: 'ISA', chapter: 54 },
  { bookId: 'ISA', chapter: 55 },
];

const BOOK_ZH: Record<string, string> = {
  JER: '耶利米书',
  EZK: '以西结书',
  ISA: '以赛亚书',
};

export function lesson16ChapterLabel(ref: Lesson16Ref): string {
  return `${BOOK_ZH[ref.bookId] ?? ref.bookId} ${ref.chapter}`;
}

export function lesson16ChapterShort(ref: Lesson16Ref): string {
  const abbr: Record<string, string> = { JER: '耶', EZK: '结', ISA: '赛' };
  return `${abbr[ref.bookId] ?? ref.bookId}${ref.chapter}`;
}

export function parseLesson16Index(raw: string | null | undefined): number {
  if (!raw) return 0;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, LESSON16_CHAPTERS.length - 1);
}