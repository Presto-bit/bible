'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { BibleBook } from '@/lib/api';
import { allowedChaptersForBook, isChapterInPlan, planBooksInSteps } from '@/lib/plan_navigation';
import type { PlanStep } from '@/lib/plan_steps';
import { CatalogBookCell } from '@/components/reader/CatalogBookCell';
import { useCloseOnTabNav } from '@/lib/use_close_on_tab_nav';

type LocTab = 'chapters' | 'books';

type Props = {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  books: BibleBook[];
  book: BibleBook;
  chapter: number;
  bookAbbr: (name: string, bookId?: string) => string;
  englishUI?: boolean;
  planSteps?: PlanStep[];
  /** 打开时默认 Tab（正文书名 → books，章号 → chapters） */
  initialTab?: LocTab;
  onPickChapter: (book: BibleBook, chapter: number) => void;
  onClose: () => void;
};

export function ReaderLocPopover({
  open,
  anchorRef,
  books,
  book,
  chapter,
  bookAbbr,
  englishUI = false,
  planSteps,
  initialTab = 'chapters',
  onPickChapter,
  onClose,
}: Props) {
  useCloseOnTabNav(onClose, open);
  const [tab, setTab] = useState<LocTab>('chapters');
  const [selectedBookId, setSelectedBookId] = useState(book.id);
  const [pickWarn, setPickWarn] = useState<string | null>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setSelectedBookId(book.id);
    setPickWarn(null);
  }, [open, book.id, initialTab]);

  const selectedBook = books.find((b) => b.id === selectedBookId) ?? book;

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) return;
    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const r = anchor.getBoundingClientRect();
      const maxW = Math.min(408, window.innerWidth - 16);
      let left = r.left;
      if (left + maxW > window.innerWidth - 8) {
        left = window.innerWidth - 8 - maxW;
      }
      setStyle({
        top: r.bottom + 6,
        left: Math.max(8, left),
        width: maxW,
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open || tab !== 'chapters') return;
    const el = panelRef.current?.querySelector('.chapter-cell-active');
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, tab, selectedBook.id, chapter, book.id]);

  const planBookIds = planSteps?.length ? new Set(planBooksInSteps(planSteps)) : null;
  const visibleBooks = planBookIds
    ? books.filter((b) => planBookIds.has(b.id))
    : books;
  const allowedChaptersForSelected = planSteps?.length
    ? new Set(allowedChaptersForBook(planSteps, selectedBook.id))
    : null;

  const tryPickChapter = (b: BibleBook, n: number) => {
    if (planSteps?.length && !isChapterInPlan(planSteps, b.id, n)) {
      setPickWarn(englishUI ? 'This chapter is not in today’s plan' : '该章节不在今日计划内');
      return;
    }
    onPickChapter(b, n);
    onClose();
  };

  const pickBook = (b: BibleBook) => {
    if (planBookIds && !planBookIds.has(b.id)) {
      setPickWarn(englishUI ? 'This book is not in today’s plan' : '该经卷不在今日计划内');
      return;
    }
    setPickWarn(null);
    setSelectedBookId(b.id);
    setTab('chapters');
  };

  if (!mounted || !open) return null;

  const ot = visibleBooks.filter((b) => b.testament.toUpperCase().startsWith('O'));
  const nt = visibleBooks.filter((b) => !b.testament.toUpperCase().startsWith('O'));

  const renderBookGroup = (label: string, list: BibleBook[]) => {
    if (!list.length) return null;
    return (
      <div key={label} className="reader-loc-book-group">
        <p className="reader-loc-book-label">{label}</p>
        <div className="reader-loc-book-grid">
          {list.map((b) => (
            <CatalogBookCell
              key={b.id}
              variant="reader-loc-book-cell"
              bookId={b.id}
              name={b.name}
              englishUI={englishUI}
              selected={selectedBookId === b.id}
              onClick={() => pickBook(b)}
            />
          ))}
        </div>
      </div>
    );
  };

  const popover = (
    <>
      <div
        className="reader-loc-backdrop"
        data-dismiss-on-tab-nav
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        className="reader-loc-popover"
        style={style}
        role="dialog"
        aria-label={englishUI ? 'Select book and chapter' : '选择经卷与章节'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="reader-loc-popover-head">
          <strong>{selectedBook.name}</strong>
          <span className="muted reader-loc-popover-sub">
            {tab === 'chapters'
              ? (selectedBook.id === book.id
                ? (englishUI ? `Chapter ${chapter}` : `第 ${chapter} 章`)
                : (englishUI ? 'Chapter' : '选章'))
              : (englishUI ? 'Book' : '选卷')}
          </span>
        </div>

        {pickWarn && <p className="reader-loc-warn">{pickWarn}</p>}

        <div className="seg-tabs reader-loc-seg-tabs">
          <button
            type="button"
            className={`seg-tab ${tab === 'books' ? 'seg-tab-active' : ''}`}
            onClick={() => { setTab('books'); setPickWarn(null); }}
          >
            {englishUI ? 'Books' : '卷'}
          </button>
          <button
            type="button"
            className={`seg-tab ${tab === 'chapters' ? 'seg-tab-active' : ''}`}
            onClick={() => { setTab('chapters'); setPickWarn(null); }}
          >
            {englishUI ? 'Chapters' : '章'}
          </button>
        </div>

        {tab === 'chapters' ? (
          <div className="reader-loc-chapters">
            <div className="chapter-grid reader-loc-chapter-grid">
              {Array.from({ length: selectedBook.chapter_count }, (_, i) => i + 1).map((n) => {
                const disabled =
                  allowedChaptersForSelected != null && !allowedChaptersForSelected.has(n);
                const isCurrent =
                  selectedBook.id === book.id && chapter === n;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={disabled}
                    className={`chapter-cell${
                      isCurrent ? ' chapter-cell-active' : ''
                    }${disabled ? ' chapter-cell-disabled' : ''}`}
                    onClick={() => tryPickChapter(selectedBook, n)}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="reader-loc-books">
            {renderBookGroup(englishUI ? 'Old Testament' : '旧约', ot)}
            {renderBookGroup(englishUI ? 'New Testament' : '新约', nt)}
          </div>
        )}
      </div>
    </>
  );

  return createPortal(
    <div className="app-body-portal-layer" data-app-body-portal>
      {popover}
    </div>,
    document.body,
  );
}
