'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { BibleBook } from '@/lib/api';
import { seededBooks } from '@/lib/bible_local';
import { loadChapterReaderBundle, type ChapterReaderBundle } from '@/lib/chapter_reader_bundle';
import { formatQuotesForDisplay, getQuoteDisplayMode } from '@/lib/quote_display';
import {
  fontFamilyCss,
  getFontFamily,
  getReaderFontPx,
} from '@/lib/reader_preferences';
import { isPoetryBook } from '@/lib/paragraphs';
import ReaderChapterPeek from '@/components/reader/ReaderChapterPeek';
import { useReaderPageTurn } from '@/components/reader/useReaderPageTurn';
import { useReaderDisplayPrefs } from '@/hooks/useReaderDisplayPrefs';
import { shellTapProps } from '@/lib/shell_tap';
import type { HighlightMark } from '@/lib/reader_highlights';

const EMPTY_HIGHLIGHTS: Record<string, HighlightMark> = {};
import {
  LESSON16_CHAPTERS,
  LESSON16_TITLE,
  lesson16ChapterLabel,
  lesson16ChapterShort,
  parseLesson16Index,
} from '@/lib/lesson16_corpus';
import { resetReaderScroll } from '@/lib/reader_viewport';

export default function Lesson16Reader() {
  const search = useSearchParams();
  const router = useRouter();
  const index = parseLesson16Index(search.get('i'));
  const ref = LESSON16_CHAPTERS[index];

  const books = useMemo(() => {
    try {
      return seededBooks();
    } catch {
      return [] as BibleBook[];
    }
  }, []);

  const book = useMemo(
    () => books.find((b) => b.id === ref.bookId) ?? null,
    [books, ref.bookId],
  );

  const { theme, verseNo, mainVersionId, hydrated } = useReaderDisplayPrefs();
  const [bundle, setBundle] = useState<ChapterReaderBundle | null>(null);
  const [peekPrev, setPeekPrev] = useState<ChapterReaderBundle | null>(null);
  const [peekNext, setPeekNext] = useState<ChapterReaderBundle | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const peekPrevPanelRef = useRef<HTMLDivElement>(null);
  const peekNextPanelRef = useRef<HTMLDivElement>(null);

  const fontPx = hydrated ? getReaderFontPx() : 18;
  const fontFamily = hydrated ? getFontFamily() : 'serif';

  const verseBlockStyleFor = useCallback(
    (bookId: string) => ({
      fontSize: fontPx,
      fontFamily: fontFamilyCss(fontFamily),
      lineHeight: isPoetryBook(bookId) ? 2.1 : 1.9,
    }),
    [fontPx, fontFamily],
  );

  const renderVerseBody = useCallback((text: string) => formatQuotesForDisplay(text, getQuoteDisplayMode()), []);

  const syncUrl = useCallback(
    (nextIndex: number) => {
      const url = new URL(window.location.href);
      if (nextIndex <= 0) url.searchParams.delete('i');
      else url.searchParams.set('i', String(nextIndex));
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
    },
    [router],
  );

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(LESSON16_CHAPTERS.length - 1, nextIndex));
      syncUrl(clamped);
      resetReaderScroll(contentRef.current);
      resetReaderScroll(peekPrevPanelRef.current);
      resetReaderScroll(peekNextPanelRef.current);
    },
    [syncUrl],
  );

  const loadRef = useCallback(
    async (r: (typeof LESSON16_CHAPTERS)[number]) => {
      const b = await loadChapterReaderBundle(r.bookId, r.chapter, { mainVersionId });
      return b;
    },
    [mainVersionId],
  );

  useEffect(() => {
    let cancelled = false;
    setErr(null);
    void loadRef(ref).then((b) => {
      if (cancelled) return;
      if (!b?.verses?.length) setErr('本章暂时无法加载，请检查网络后重试。');
      setBundle(b);
    });
    return () => {
      cancelled = true;
    };
  }, [ref, loadRef]);

  useEffect(() => {
    const prevRef = index > 0 ? LESSON16_CHAPTERS[index - 1] : null;
    const nextRef = index < LESSON16_CHAPTERS.length - 1 ? LESSON16_CHAPTERS[index + 1] : null;
    let cancelled = false;
    void (async () => {
      const [p, n] = await Promise.all([
        prevRef ? loadRef(prevRef) : Promise.resolve(null),
        nextRef ? loadRef(nextRef) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      setPeekPrev(p);
      setPeekNext(n);
    })();
    return () => {
      cancelled = true;
    };
  }, [index, loadRef]);

  useEffect(() => {
    document.body.classList.add('reader-active', `reader-theme-${theme}`);
    return () => {
      document.body.classList.remove('reader-active', `reader-theme-${theme}`);
    };
  }, [theme]);

  const turn = useReaderPageTurn({
    enabled: true,
    canPrev: index > 0,
    canNext: index < LESSON16_CHAPTERS.length - 1,
    blocked: pickerOpen,
    onChapterChange: (delta) => {
      goToIndex(index + delta);
    },
    onDragApproach: (delta) => {
      const target = index + delta;
      if (target < 0 || target >= LESSON16_CHAPTERS.length) return;
      const r = LESSON16_CHAPTERS[target];
      void loadRef(r);
    },
  });

  const chapterTitle = book
    ? `${book.name} · 第 ${ref.chapter} 章`
    : lesson16ChapterLabel(ref);

  const prevRef = index > 0 ? LESSON16_CHAPTERS[index - 1] : null;
  const nextRef = index < LESSON16_CHAPTERS.length - 1 ? LESSON16_CHAPTERS[index + 1] : null;

  return (
    <main
      className={`container reader-page reader-theme-${theme} lesson16-reader ${
        isPoetryBook(ref.bookId) ? 'reader-poetry' : 'reader-prose'
      }`}
    >
      <div className="reader-topbar lesson16-reader-topbar">
        <div className="reader-topbar-left">
          <Link href="/16/ppt" className="lesson16-top-link" prefetch>
            讲义
          </Link>
          <div className="reader-loc-wrap">
            <button
              type="button"
              className={`reader-loc${pickerOpen ? ' is-open' : ''}`}
              aria-expanded={pickerOpen}
              {...shellTapProps({
                preventDefault: true,
                onTap: () => setPickerOpen((v) => !v),
              })}
            >
              {lesson16ChapterShort(ref)}
              <span className="reader-loc-chevron" aria-hidden>
                ▾
              </span>
            </button>
          </div>
        </div>
        <div className="reader-topbar-right lesson16-reader-meta">
          <span className="lesson16-reader-progress" aria-live="polite">
            {index + 1}/{LESSON16_CHAPTERS.length}
          </span>
        </div>
      </div>

      {pickerOpen ? (
        <div
          className="lesson16-chapter-picker"
          role="dialog"
          aria-label="选择经文章节"
        >
          <p className="lesson16-picker-kicker">{LESSON16_TITLE}</p>
          <ul className="lesson16-picker-list">
            {LESSON16_CHAPTERS.map((c, i) => (
              <li key={`${c.bookId}-${c.chapter}`}>
                <button
                  type="button"
                  className={`lesson16-picker-item${i === index ? ' is-active' : ''}`}
                  {...shellTapProps({
                    onTap: () => {
                      goToIndex(i);
                      setPickerOpen(false);
                    },
                  })}
                >
                  {lesson16ChapterLabel(c)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="reader-body">
        <div className="reader-chapter-head">
          <span className="reader-chapter-title">{chapterTitle}</span>
          <span className="lesson16-reader-swipe-hint muted">左右滑动切换本章阅读列表中的章节</span>
        </div>

        <div className="reader-content reader-content-turn">
          <div
            className={`reader-turn-viewport${turn.turning ? ' is-turning' : ''}`}
            ref={turn.viewportRef}
            onPointerDown={turn.onPointerDown}
            onPointerMove={turn.onPointerMove}
            onPointerUp={turn.onPointerUp}
            onPointerCancel={turn.onPointerCancel}
          >
            <div
              className="reader-turn-track"
              ref={turn.trackRef}
              style={{ transform: 'translateX(-33.3333%)' }}
            >
              <div ref={peekPrevPanelRef} className="reader-turn-panel reader-turn-panel-peek" aria-hidden>
                <ReaderChapterPeek
                  bookId={prevRef?.bookId ?? ref.bookId}
                  chapter={prevRef?.chapter ?? 0}
                  verses={peekPrev?.verses ?? null}
                  structureVerses={peekPrev?.layoutVerses ?? null}
                  outline={peekPrev?.outline ?? []}
                  paragraphRanges={peekPrev?.paragraphRanges}
                  layout="single"
                  englishUI={false}
                  verseNo={verseNo}
                  verseBlockStyle={verseBlockStyleFor(prevRef?.bookId ?? ref.bookId)}
                  renderVerseBody={(text) => renderVerseBody(text)}
                  highlightMap={EMPTY_HIGHLIGHTS}
                  underlinesOn={false}
                />
              </div>
              <div ref={contentRef} className="reader-turn-panel reader-turn-panel-active">
                <div className="reader-turn-peek">
                  {err ? (
                    <p className="muted lesson16-reader-error">{err}</p>
                  ) : (
                    <ReaderChapterPeek
                      bookId={ref.bookId}
                      chapter={ref.chapter}
                      verses={bundle?.verses ?? null}
                      structureVerses={bundle?.layoutVerses ?? null}
                      outline={bundle?.outline ?? []}
                      paragraphRanges={bundle?.paragraphRanges}
                      layout="single"
                      englishUI={false}
                      verseNo={verseNo}
                      verseBlockStyle={verseBlockStyleFor(ref.bookId)}
                      renderVerseBody={(text) => renderVerseBody(text)}
                      highlightMap={EMPTY_HIGHLIGHTS}
                      underlinesOn={false}
                    />
                  )}
                </div>
              </div>
              <div ref={peekNextPanelRef} className="reader-turn-panel reader-turn-panel-peek" aria-hidden>
                <ReaderChapterPeek
                  bookId={nextRef?.bookId ?? ref.bookId}
                  chapter={nextRef?.chapter ?? 0}
                  verses={peekNext?.verses ?? null}
                  structureVerses={peekNext?.layoutVerses ?? null}
                  outline={peekNext?.outline ?? []}
                  paragraphRanges={peekNext?.paragraphRanges}
                  layout="single"
                  englishUI={false}
                  verseNo={verseNo}
                  verseBlockStyle={verseBlockStyleFor(nextRef?.bookId ?? ref.bookId)}
                  renderVerseBody={(text) => renderVerseBody(text)}
                  highlightMap={EMPTY_HIGHLIGHTS}
                  underlinesOn={false}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav className="lesson16-reader-dots" aria-label="章节进度">
        {LESSON16_CHAPTERS.map((c, i) => (
          <button
            key={`${c.bookId}-${c.chapter}-dot`}
            type="button"
            className={`lesson16-dot${i === index ? ' is-active' : ''}`}
            aria-label={lesson16ChapterLabel(c)}
            aria-current={i === index ? 'step' : undefined}
            {...shellTapProps({ onTap: () => goToIndex(i) })}
          />
        ))}
      </nav>
    </main>
  );
}