'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { shellTapProps } from '@/lib/shell_tap';
import { useHorizontalSwipeAction } from '@/lib/use_horizontal_swipe_action';
import {
  LESSON16_READING_HINT,
  LESSON16_SUBTITLE,
  LESSON16_TITLE,
} from '@/lib/lesson16_corpus';
import {
  LESSON16_APPLY_INTRO,
  LESSON16_APPLY_OPTIONS,
  LESSON16_APPLY_PRAYER,
  LESSON16_APPLY_STORAGE_KEY,
  LESSON16_CORE_BLOCKS,
  LESSON16_GUIDE_BODY,
  LESSON16_GUIDE_READ_LINK,
  LESSON16_INTRO_BLOCKS,
  LESSON16_INTRO_OPENING,
  LESSON16_ONE_LINER,
  LESSON16_OUTCOMES,
  LESSON16_PANORAMA_BLOCKS,
  LESSON16_PANORAMA_CLOSE,
  LESSON16_PATH,
  LESSON16_SLIDES,
  type Lesson16SlideMeta,
  type Lesson16TeachBlock,
} from '@/lib/lesson16_deck';

type ApplyDraft = {
  optionId: string | null;
  planWhat: string;
  shareLine: string;
};

const EMPTY_APPLY: ApplyDraft = {
  optionId: null,
  planWhat: '',
  shareLine: '',
};

function parseSlideIndex(raw: string | null): number {
  if (!raw) return 0;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, LESSON16_SLIDES.length - 1);
}

function loadApplyDraft(): ApplyDraft {
  if (typeof window === 'undefined') return EMPTY_APPLY;
  try {
    const raw = localStorage.getItem(LESSON16_APPLY_STORAGE_KEY);
    if (!raw) return EMPTY_APPLY;
    const parsed = JSON.parse(raw) as ApplyDraft;
    return { ...EMPTY_APPLY, ...parsed };
  } catch {
    return EMPTY_APPLY;
  }
}

function TeachBlock({ block }: { block: Lesson16TeachBlock }) {
  return (
    <article className="lesson16-teach-block">
      {block.hook ? <p className="lesson16-hook">{block.hook}</p> : null}
      <h3 className="lesson16-teach-title">{block.title}</h3>
      {block.body.map((p, i) => (
        <p key={`${block.id}-${i}`} className="lesson16-prose">
          {p}
        </p>
      ))}
      {block.refs ? <p className="lesson16-refs">可对照：{block.refs}</p> : null}
    </article>
  );
}

function SlideBody({ slide }: { slide: Lesson16SlideMeta }) {
  switch (slide.kind) {
    case 'cover':
      return (
        <div className="lesson16-slide-cover">
          <p className="lesson16-eyebrow">陪你读 · 第 16 课</p>
          <h1 className="lesson16-slide-title">{LESSON16_TITLE}</h1>
          <p className="lesson16-slide-sub">{LESSON16_SUBTITLE}</p>
          <p className="lesson16-prose lesson16-cover-lead">
            这一页起是讲解，不是备课提纲。你可以独自静读，也可以在小组里一人读一段、一起翻页。
          </p>
          <div className="lesson16-reading-box">
            <span className="lesson16-reading-label">建议先读</span>
            <p>{LESSON16_READING_HINT}</p>
            <Link href="/16" className="lesson16-reading-link" prefetch>
              打开经文阅读 →
            </Link>
          </div>
        </div>
      );
    case 'outcomes':
      return (
        <section>
          <h2 className="lesson16-h2">这一课，我们会更接近……</h2>
          <ul className="lesson16-outcomes">
            {LESSON16_OUTCOMES.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </section>
      );
    case 'path':
      return (
        <section>
          <h2 className="lesson16-h2">怎么读这一课</h2>
          <ol className="lesson16-path">
            {LESSON16_PATH.map((step, i) => (
              <li key={step.key}>
                <span className="lesson16-path-num">{i + 1}</span>
                <div>
                  <span className="lesson16-path-label">{step.label}</span>
                  <p className="lesson16-path-hint">{step.hint}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      );
    case 'intro':
      return (
        <section>
          <h2 className="lesson16-h2">从哪里进入</h2>
          <p className="lesson16-prose">{LESSON16_INTRO_OPENING}</p>
          {LESSON16_INTRO_BLOCKS.map((block) => (
            <TeachBlock key={block.id} block={block} />
          ))}
        </section>
      );
    case 'guide':
      return (
        <section>
          <h2 className="lesson16-h2">先知说了什么</h2>
          <p className="lesson16-prose lesson16-muted-link">
            {LESSON16_GUIDE_READ_LINK}{' '}
            <Link href="/16" prefetch>
              去读经
            </Link>
          </p>
          {LESSON16_GUIDE_BODY.map((p, i) => (
            <p key={`guide-${i}`} className="lesson16-prose">
              {p}
            </p>
          ))}
        </section>
      );
    case 'core':
      return (
        <section>
          <h2 className="lesson16-h2">四个关键问题</h2>
          <p className="lesson16-lead">
            每一节都可以先停顿几秒，再回到经文；下面的讲解帮你把观察连成理解。
          </p>
          {LESSON16_CORE_BLOCKS.map((block) => (
            <TeachBlock key={block.id} block={block} />
          ))}
        </section>
      );
    case 'panorama':
      return (
        <section>
          <h2 className="lesson16-h2">串起整本圣经</h2>
          <p className="lesson16-lead">把今天的段落放进盟约整条故事里来看。</p>
          {LESSON16_PANORAMA_BLOCKS.map((block) => (
            <TeachBlock key={block.id} block={block} />
          ))}
          <p className="lesson16-prose lesson16-close-line">{LESSON16_PANORAMA_CLOSE}</p>
        </section>
      );
    case 'oneliner':
      return (
        <section className="lesson16-oneliner">
          <h2 className="lesson16-h2">带走一句话</h2>
          <blockquote>{LESSON16_ONE_LINER}</blockquote>
          <p className="lesson16-prose lesson16-oneliner-hint">
            若你愿意，把这句话记在手机备忘录里，这周任意一天再读一遍。
          </p>
        </section>
      );
    case 'apply':
      return <ApplySlide />;
    default:
      return null;
  }
}

function ApplySlide() {
  const [draft, setDraft] = useState<ApplyDraft>(EMPTY_APPLY);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(loadApplyDraft());
  }, []);

  const persist = useCallback((next: ApplyDraft) => {
    setDraft(next);
    try {
      localStorage.setItem(LESSON16_APPLY_STORAGE_KEY, JSON.stringify(next));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch {
      /* quota */
    }
  }, []);

  const selectedLabel =
    LESSON16_APPLY_OPTIONS.find((o) => o.id === draft.optionId)?.label ?? '';

  return (
    <section>
      <h2 className="lesson16-h2">这一周的脚步</h2>
      <p className="lesson16-prose">{LESSON16_APPLY_INTRO}</p>
      <ul className="lesson16-apply-list">
        {LESSON16_APPLY_OPTIONS.map((opt) => (
          <li key={opt.id}>
            <label className="lesson16-apply-opt">
              <input
                type="radio"
                name="lesson16-apply"
                checked={draft.optionId === opt.id}
                onChange={() => persist({ ...draft, optionId: opt.id })}
              />
              <span>{opt.label}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="lesson16-form-block">
        {draft.optionId ? (
          <p className="lesson16-apply-picked">
            <span className="lesson16-apply-picked-label">我选的方向</span>
            {selectedLabel}
          </p>
        ) : null}
        <label className="lesson16-field">
          <span>具体计划：对谁、做什么、什么时候</span>
          <textarea
            rows={3}
            value={draft.planWhat}
            onChange={(e) => persist({ ...draft, planWhat: e.target.value })}
            placeholder="写一件小而真实的事"
          />
        </label>
        <label className="lesson16-field">
          <span>若与人分享，我可以这样说</span>
          <textarea
            rows={2}
            value={draft.shareLine}
            onChange={(e) => persist({ ...draft, shareLine: e.target.value })}
            placeholder="我这周想练习的是……"
          />
        </label>
      </div>
      {saved ? <p className="lesson16-saved-hint">已保存在本机，只有你能看到</p> : null}
      <aside className="lesson16-prayer">
        <strong>你可以这样祷告</strong>
        <p>{LESSON16_APPLY_PRAYER}</p>
      </aside>
    </section>
  );
}

export default function Lesson16Deck() {
  const search = useSearchParams();
  const router = useRouter();
  const slideIndex = parseSlideIndex(search.get('s'));
  const slide = LESSON16_SLIDES[slideIndex];
  const [tocOpen, setTocOpen] = useState(false);

  const goSlide = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(LESSON16_SLIDES.length - 1, next));
      const url = new URL(window.location.href);
      if (clamped <= 0) url.searchParams.delete('s');
      else url.searchParams.set('s', String(clamped));
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
      setTocOpen(false);
    },
    [router],
  );

  const swipe = useHorizontalSwipeAction({
    onSwipeLeft: () => goSlide(slideIndex + 1),
    onSwipeRight: () => goSlide(slideIndex - 1),
    enabled: !tocOpen,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') goSlide(slideIndex + 1);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') goSlide(slideIndex - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goSlide, slideIndex]);

  const progress = useMemo(
    () => `${slideIndex + 1} / ${LESSON16_SLIDES.length}`,
    [slideIndex],
  );

  return (
    <div className="lesson16-deck">
      <header className="lesson16-deck-top">
        <Link href="/16" className="lesson16-top-link" prefetch>
          经文
        </Link>
        <button
          type="button"
          className="lesson16-deck-title-btn"
          {...shellTapProps({ onTap: () => setTocOpen((v) => !v) })}
        >
          {slide.title}
          <span className="reader-loc-chevron" aria-hidden>
            ▾
          </span>
        </button>
        <span className="lesson16-deck-progress">{progress}</span>
      </header>

      {tocOpen ? (
        <nav className="lesson16-toc" aria-label="讲解目录">
          <ul>
            {LESSON16_SLIDES.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`lesson16-toc-item${i === slideIndex ? ' is-active' : ''}`}
                  {...shellTapProps({ onTap: () => goSlide(i) })}
                >
                  {i + 1}. {s.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <main
        className="lesson16-deck-stage"
        onTouchStart={swipe.onTouchStart}
        onTouchMove={swipe.onTouchMove}
        onTouchEnd={swipe.onTouchEnd}
        onTouchCancel={swipe.onTouchCancel}
        style={
          swipe.dragX
            ? { transform: `translateX(${swipe.dragX * 0.35}px)` }
            : undefined
        }
      >
        <div className="lesson16-deck-card" key={slide.id}>
          <SlideBody slide={slide} />
        </div>
      </main>

      <footer className="lesson16-deck-footer">
        <button
          type="button"
          className="lesson16-nav-btn"
          disabled={slideIndex <= 0}
          {...shellTapProps({ onTap: () => goSlide(slideIndex - 1) })}
        >
          上一页
        </button>
        <div className="lesson16-deck-dots" aria-hidden>
          {LESSON16_SLIDES.map((s, i) => (
            <span
              key={s.id}
              className={`lesson16-dot${i === slideIndex ? ' is-active' : ''}`}
            />
          ))}
        </div>
        <button
          type="button"
          className="lesson16-nav-btn primary"
          disabled={slideIndex >= LESSON16_SLIDES.length - 1}
          {...shellTapProps({ onTap: () => goSlide(slideIndex + 1) })}
        >
          下一页
        </button>
      </footer>
    </div>
  );
}