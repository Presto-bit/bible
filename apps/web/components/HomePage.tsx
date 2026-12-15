'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  api,
  currentUserId,
  ensureAccountReady,
  getDisplayName,
} from '@/lib/api';
import {
  homeApi,
  type DailyVerse,
  type DailyVerseReactPreset,
  type DailyVerseReactTopPreset,
} from '@/lib/api/home';
import { getAdminToken } from '@/lib/admin_rag';
import {
  dailyVerseWallpaperUrl,
  dailyVerseWallpaperWarmUrl,
  preloadWallpaperObjectUrl,
} from '@/lib/daily_verse_wallpaper';
import { verseDayForDate } from '@/lib/daily_clock';
import WallpaperBg from '@/components/home/WallpaperBg';
import { writeLocalDailyVerseLike, readLocalDailyVerseLike } from '@/lib/daily_verse_engagement';
import { navigateToAssistant } from '@/lib/assistant_prefill';
import { currentSeasonalEvents, dismissSeasonalBanner, isSeasonalBannerDismissed } from '@/lib/gamification';
import { getActivePlan, getPlanDay } from '@/lib/plan_progress';
import { prayerTodayHref, activePlanTodayHrefSync } from '@/lib/plan_today_href';
import { buildPlanReadingMeta, readerHref, resumeStepIndex } from '@/lib/plan_reading';
import { getPlanSession } from '@/lib/plan_session';
import { sessionProgress } from '@/lib/plan_steps';
import { buildReport, getLastRead, todayMinutes } from '@/lib/reading';
import { nextFreeReadingSuggestion } from '@/lib/suggestions';
import ErrorBanner, { errorMessage } from '@/components/ErrorBanner';
import { heroThemeClass } from '@/lib/home_rail';
import { bookIdFromReaderHref } from '@/lib/book_cover';
import { loadShelfLastRead } from '@/lib/shelf_api';
import { peekShelfListCache } from '@/lib/shelf_cache';
import {
  buildHomeTodayPanel,
  buildHomeShelfTileInput,
  type HomeTodayPanelInput,
  type HomeTodayPanelModel,
} from '@/lib/home_today_panel';
import {
  DEFAULT_EXPLORE_SPOTLIGHT,
  pickExploreSpotlight,
  type ExploreSpotlight,
} from '@/lib/explore_spotlight';
import {
  mapApiCampaignsToHomeInput,
  readCachedHomeCampaigns,
  writeCachedHomeCampaigns,
} from '@/lib/home_campaigns_cache';
import { HomeTodayPanel } from '@/components/home/HomeTodayPanel';
import { HomeGreetStreak } from '@/components/home/HomeGreetStreak';
import { HomeHeroCarousel } from '@/components/home/HomeHeroCarousel';
import { homeGreeting } from '@/lib/home_greeting';
import {
  consumeCheckinFlash,
  consumePlanDoneHomeHaptic,
  isPlanDayDoneToday,
  isWelcomeBackGap,
  markPlanDayDoneToday,
  shouldPlayHomeStagger,
  todayHasReadingActivity,
} from '@/lib/home_liveness';
import {
  peiaiStaggerDurationMs,
  peiaiStaggerProps,
} from '@/lib/peiai_motion';
import { buildHomeGroupRailInput } from '@/lib/home_social_line';
import { HomeSkeleton } from '@/components/Skeleton';
import {
  type HeroBCampaign,
  preloadHeroBCampaignImage,
  readCachedHeroBCampaign,
  writeCachedHeroBCampaign,
} from '@/lib/hero_b_campaign';
import { consumeHeroReturnToVerse } from '@/lib/hero_b_nav';
import { useTabKeepAlive } from '@/components/shell/TabKeepAliveContext';
import {
  buildHomeGrowthModel,
  occupiedFromTodayPanel,
  type HomeGrowthFeatureInput,
  type HomeGrowthModel,
} from '@/lib/home_growth_cards';
import { formatDailyVerseQuote, dailyVerseReaderHref } from '@/lib/daily_verse_display';
import { HomeGrowthStack } from '@/components/home/HomeGrowthStack';
import { readCachedDailyVerse, writeCachedDailyVerse } from '@/lib/daily_verse_cache';
import { bookIdToChineseName } from '@/lib/ref_label';
import { timedPerf } from '@/lib/perf_rum';
import { watchChinaDayChange } from '@/lib/daily_clock';
import { subscribeLocalDataChanged } from '@/lib/local_data_events';
import { getSyncState, subscribeSyncState } from '@/lib/sync_status';
import { navigateAppHref } from '@/lib/pwa_tab_nav';
import { shellTapProps } from '@/lib/shell_tap';
import { markHomeBootstrapReady } from '@/lib/offline_bootstrap';
import {
  hasBrandSplashDone,
  subscribeBrandSplashDone,
} from '@/lib/brand_splash';
import HomeOnboardingBanner from '@/components/home/HomeOnboardingBanner';
import {
  HOME_BOOTSTRAP_TTL_MS,
  HOME_RAIL_NET_TTL_MS,
  HOME_REFRESH_DEBOUNCE_MS,
  shouldFetchHomeNetwork,
} from '@/lib/home_refresh';
import {
  useHomePullRefresh,
  usePrefersReducedMotion,
} from '@/lib/use_home_pull_refresh';
import { hapticLight, hapticSuccess } from '@/lib/haptic';


const DailyVerseWallpaper = dynamic(() => import('@/components/DailyVerseWallpaper'), { ssr: false });
const DailyVerseReactSheet = dynamic(() => import('@/components/DailyVerseReactSheet'), { ssr: false });
const PlusMenu = dynamic(() => import('@/components/PlusMenu'), { ssr: false });

function shelfTileFromLocal() {
  if (typeof window === 'undefined') return buildHomeShelfTileInput();
  const last = loadShelfLastRead();
  const bookId = last?.bookId;
  const book = bookId
    ? peekShelfListCache(true)?.items.find((b) => b.id === bookId)
    : undefined;
  return buildHomeShelfTileInput({
    bookId,
    title: book?.title,
    sub: book?.subtitle || undefined,
  });
}

export default function HomePageClient({ paneActive = true }: { paneActive?: boolean }) {
  const [dv, setDv] = useState<DailyVerse | null>(() => readCachedDailyVerse());
  const [err, setErr] = useState<string | null>(null);
  const [dvLoading, setDvLoading] = useState(() => !readCachedDailyVerse());

  const [liked, setLiked] = useState(() => {
    const cached = readCachedDailyVerse();
    if (typeof cached?.liked === 'boolean') return cached.liked;
    if (cached?.day) return readLocalDailyVerseLike(cached.day) ?? false;
    return false;
  });
  const [likeCount, setLikeCount] = useState(() => readCachedDailyVerse()?.likes_count ?? 0);
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeErr, setLikeErr] = useState<string | null>(null);
  const [reactCount, setReactCount] = useState(() => readCachedDailyVerse()?.reacts_count ?? 0);
  const [myReact, setMyReact] = useState<DailyVerseReactPreset | null>(
    () => readCachedDailyVerse()?.my_react ?? null,
  );
  const [topPresets, setTopPresets] = useState<DailyVerseReactTopPreset[]>(
    () => readCachedDailyVerse()?.top_presets ?? [],
  );
  const [reactSheetOpen, setReactSheetOpen] = useState(false);
  const [reactErr, setReactErr] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const likeBusyRef = useRef(false);
  const likedRef = useRef(false);
  const likeCountRef = useRef(0);
  const reactCountRef = useRef(0);
  const myReactRef = useRef<DailyVerseReactPreset | null>(null);
  const bootstrapGenRef = useRef(0);
  /** 点赞成功/失败后递增；bootstrap 若在点赞完成前发出则不得覆盖 liked */
  const engagementGenRef = useRef(0);
  likedRef.current = liked;
  likeCountRef.current = likeCount;
  reactCountRef.current = reactCount;
  myReactRef.current = myReact;
  const [verseFull, setVerseFull] = useState(false);
  const [heroIllustration, setHeroIllustration] = useState<string | null>(() => {
    const cached = readCachedDailyVerse();
    return cached?.day ? dailyVerseWallpaperUrl(cached.day) : null;
  });
  /** 风景图真正解码成功后才亮 has-art（否则暖灰渐变垫底，绝不露 .card 白底） */
  const [heroArtReady, setHeroArtReady] = useState(false);
  const [heroBCampaign, setHeroBCampaign] = useState<HeroBCampaign | null>(() => readCachedHeroBCampaign());
  const [heroBCampaignReady, setHeroBCampaignReady] = useState(false);
  const [bootstrapReady, setBootstrapReady] = useState(false);
  const [groupErr, setGroupErr] = useState<string | null>(null);
  const [heroResetNonce, setHeroResetNonce] = useState(0);

  useEffect(() => {
    setHeroArtReady(false);
  }, [heroIllustration]);

  // 预拉双端默认规则（勿扰/轨道槽），失败忽略
  useEffect(() => {
    void import('@/lib/client_defaults').then((m) => m.fetchClientDefaults()).catch(() => {});
  }, []);

  /** 开屏 2s 窗口内预解码 hero 壁纸（blob 预取 + 解码），减少撤遮罩后换肤跳变 */
  useEffect(() => {
    if (!heroIllustration) return;
    let cancelled = false;
    const img = new Image();
    img.src = heroIllustration;
    void (typeof img.decode === 'function' ? img.decode() : Promise.resolve())
      .then(() => {
        if (!cancelled) setHeroArtReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [heroIllustration]);

  const applyHeroBCampaign = useCallback(async (campaign: HeroBCampaign | null) => {
    if (!campaign) {
      setHeroBCampaign(null);
      setHeroBCampaignReady(false);
      writeCachedHeroBCampaign(null);
      return;
    }
    const ok = await preloadHeroBCampaignImage(campaign);
    if (!ok) {
      setHeroBCampaign(null);
      setHeroBCampaignReady(false);
      return;
    }
    setHeroBCampaign(campaign);
    setHeroBCampaignReady(true);
    writeCachedHeroBCampaign(campaign);
  }, []);

  /** bootstrap 写完活动缓存后触发本地面板重绘（避免依赖 refreshRail 声明顺序） */
  const applyCachedCampaignsPaintRef = useRef<() => void>(() => {});

  const loadHomeBootstrap = useCallback(() => {
    const gen = ++bootstrapGenRef.current;
    const engagementAtStart = engagementGenRef.current;
    setErr(null);
    setBootstrapReady(false);
    const cached = readCachedDailyVerse();
    // 有缓存立刻出字，不等账号/网络
    if (cached) {
      setDv(cached);
      setDvLoading(false);
      void applyHeroBCampaign(readCachedHeroBCampaign()).then(() => {
        if (gen === bootstrapGenRef.current) setBootstrapReady(true);
      });
    } else {
      setDvLoading(true);
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (!cached) {
        setDvLoading(false);
        setBootstrapReady(true);
      }
      markHomeBootstrapReady();
      return;
    }

    // 账号建档与 bootstrap 并行：每日经文不阻塞在 ensureAccountReady 上
    void ensureAccountReady().catch(() => {});
      void homeApi
      .homeBootstrap()
      .then((boot) => {
        if (gen !== bootstrapGenRef.current) return;
        const v = boot.dailyVerse;
        const day = v.day ?? 0;
        const likedVal =
          typeof v.liked === 'boolean'
            ? v.liked
            : (day > 0 ? readLocalDailyVerseLike(day) : null) ?? false;
        const countVal = v.likes_count ?? 0;
        const reactCountVal = v.reacts_count ?? 0;
        const myReactVal = v.my_react ?? null;
        const topPresetsVal = v.top_presets ?? [];
        const applyEngagement =
          !likeBusyRef.current
          && engagementAtStart === engagementGenRef.current;
        const cacheLiked = applyEngagement ? likedVal : likedRef.current;
        const cacheCount = applyEngagement ? countVal : likeCountRef.current;
        const cacheReactCount = applyEngagement ? reactCountVal : reactCountRef.current;
        const cacheMyReact = applyEngagement ? myReactVal : myReactRef.current;
        setDv(v);
        writeCachedDailyVerse({
          ...v,
          liked: cacheLiked,
          likes_count: cacheCount,
          reacts_count: cacheReactCount,
          my_react: cacheMyReact,
          top_presets: applyEngagement ? topPresetsVal : (readCachedDailyVerse()?.top_presets ?? []),
        });
        if (applyEngagement) {
          setLiked(likedVal);
          setLikeCount(countVal);
          setReactCount(reactCountVal);
          setMyReact(myReactVal);
          setTopPresets(topPresetsVal);
          if (day) writeLocalDailyVerseLike(day, likedVal);
        }
        // Hero 图预载不挡首屏与经包调度
        void applyHeroBCampaign(boot.heroBCampaign);
        if (Array.isArray(boot.railCampaigns)) {
          const next = mapApiCampaignsToHomeInput(boot.railCampaigns);
          const prev = readCachedHomeCampaigns({ allowStale: true });
          // 后端无 uid 时固定返回 []；与 ensureAccountReady 并行时、或 admin token
          // 抢占 Authorization 时，空列表会冲掉本地「50天同行」等活动卡，主卡回退成「继续」。
          // 仅在「已登录用户会话且非 admin token 抢占」时信任空结果。
          const trustEmpty =
            Boolean(currentUserId()) && !getAdminToken();
          if (next.length > 0 || !prev?.length || trustEmpty) {
            writeCachedHomeCampaigns(next);
            applyCachedCampaignsPaintRef.current();
          }
        }
      })
      .catch((e) => {
        if (gen !== bootstrapGenRef.current) return;
        const fallback = readCachedDailyVerse();
        if (fallback) {
          setDv(fallback);
          setErr(null);
          void applyHeroBCampaign(readCachedHeroBCampaign());
        } else {
          setErr(errorMessage(e, '内容加载失败'));
          setHeroBCampaign(null);
          setHeroBCampaignReady(false);
        }
      })
      .finally(() => {
        if (gen !== bootstrapGenRef.current) return;
        setDvLoading(false);
        setBootstrapReady(true);
        markHomeBootstrapReady();
      });
  }, [applyHeroBCampaign]);

  const reloadDailyContent = useCallback(() => {
    loadHomeBootstrap();
  }, [loadHomeBootstrap]);

  const plusBtnRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  const go = useCallback((href: string) => {
    navigateAppHref(href, router);
  }, [router]);

  const [plusOpen, setPlusOpen] = useState(false);
  /** backdrop 关闭后同一次触控会穿透到加号；450ms 内忽略重开（对齐 shellTap 去重） */
  const plusSuppressOpenUntilRef = useRef(0);
  const openPlusMenu = useCallback(() => {
    if (performance.now() < plusSuppressOpenUntilRef.current) return;
    setPlusOpen(true);
  }, []);
  const closePlusMenu = useCallback(() => {
    plusSuppressOpenUntilRef.current = performance.now() + 450;
    setPlusOpen(false);
  }, []);
  const [todayPanel, setTodayPanel] = useState<HomeTodayPanelModel | null>(null);
  const [growthModel, setGrowthModel] = useState<HomeGrowthModel | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return buildHomeGrowthModel();
    } catch {
      return null;
    }
  });
  const [themeFeature, setThemeFeature] = useState<HomeGrowthFeatureInput | null>(() => ({
    title: '探索经文主题',
    detail: '圣经知识专题',
    href: '/knowledge',
  }));
  const themeFeatureRef = useRef<HomeGrowthFeatureInput | null>({
    title: '探索经文主题',
    detail: '圣经知识专题',
    href: '/knowledge',
  });
  const [ptrToast, setPtrToast] = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [greeting, setGreeting] = useState(() =>
    typeof window === 'undefined' ? '你好' : homeGreeting(),
  );
  const [likePop, setLikePop] = useState(false);
  const [groupFlash, setGroupFlash] = useState(false);
  const [staggerEnter, setStaggerEnter] = useState(false);
  const [summaryFlash, setSummaryFlash] = useState(false);
  const { activeTab } = useTabKeepAlive();
  const seasonal = currentSeasonalEvents();
  const seasonalId = seasonal[0]?.id ?? '';
  const [seasonalDismissedId, setSeasonalDismissedId] = useState<string | null>(null);
  useEffect(() => {
    if (!seasonalId) return;
    if (isSeasonalBannerDismissed(seasonalId)) setSeasonalDismissedId(seasonalId);
  }, [seasonalId]);
  const homeAwake = paneActive && (activeTab == null || activeTab === 'home');
  const reducedMotion = usePrefersReducedMotion();

  // 离开首页时关掉「+」菜单，避免透明全屏 backdrop 挂在 body 上吞其它 Tab 点击
  useEffect(() => {
    if (!homeAwake) setPlusOpen(false);
  }, [homeAwake]);

  const showHomeSkeleton = !dv && dvLoading && !todayPanel;
  const hideSeasonalForCampaign = Boolean(
    todayPanel?.activity?.id?.startsWith('campaign-'),
  );
  const seasonalDismissed = Boolean(seasonalId && seasonalDismissedId === seasonalId);
  const hasSeasonal = Boolean(seasonal[0] && !hideSeasonalForCampaign && !seasonalDismissed);
  const homeStagger = {
    seasonal: hasSeasonal ? 0 : -1,
    hero: hasSeasonal ? 1 : 0,
    today: (hasSeasonal ? 1 : 0) + 1,
    onboarding: (hasSeasonal ? 1 : 0) + 2,
    growth: (hasSeasonal ? 1 : 0) + 3,
  };
  const homeStaggerMaxIndex =
    homeStagger.growth + Math.max(0, (growthModel?.cards.length ?? 1) - 1);

  const panelLiveness = useCallback(
    (): Pick<
      HomeTodayPanelInput,
      'planDoneToday' | 'readToday' | 'welcomeBack'
    > => ({
      planDoneToday: isPlanDayDoneToday(),
      readToday: todayHasReadingActivity(),
      welcomeBack: isWelcomeBackGap(),
    }),
    [],
  );

  useEffect(() => {
    const url = dailyVerseWallpaperWarmUrl(dv?.day ?? verseDayForDate());
    let cancelled = false;
    let blobUrl: string | null = null;
    setHeroArtReady(false);
    setHeroIllustration(url);
    void preloadWallpaperObjectUrl(url).then((display) => {
      if (cancelled) {
        if (display.startsWith('blob:')) URL.revokeObjectURL(display);
        return;
      }
      if (display.startsWith('blob:')) blobUrl = display;
      setHeroIllustration(display);
    });
    void import('@/lib/home_tile_image_cache').then(({ ensureHomeTileImages }) => {
      void ensureHomeTileImages([url]);
    });
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [dv?.day]);

  const lastRailNetAtRef = useRef(0);
  const lastBootstrapAtRef = useRef(0);
  const homeRefreshTimerRef = useRef<number | null>(null);
  const lastGroupInputRef = useRef<HomeTodayPanelInput['group']>(undefined);
  const lastHadGroupsRef = useRef(false);
  const bibleWarmupOnceRef = useRef(false);
  const exploreSpotlightRef = useRef<ExploreSpotlight>(DEFAULT_EXPLORE_SPOTLIGHT);
  const [exploreSpotlight, setExploreSpotlight] = useState<ExploreSpotlight>(
    DEFAULT_EXPLORE_SPOTLIGHT,
  );

  useEffect(() => {
    themeFeatureRef.current = themeFeature;
  }, [themeFeature]);

  useEffect(() => {
    void api
      .knowledgeLayouts()
      .then((res) => {
        const picked =
          pickExploreSpotlight(res.layouts || []) || DEFAULT_EXPLORE_SPOTLIGHT;
        exploreSpotlightRef.current = picked;
        setExploreSpotlight(picked);
        const next: HomeGrowthFeatureInput = {
          title: picked.title,
          detail: picked.hook,
          href: picked.href,
        };
        themeFeatureRef.current = next;
        setThemeFeature(next);
      })
      .catch(() => {
        exploreSpotlightRef.current = DEFAULT_EXPLORE_SPOTLIGHT;
      });
  }, []);

  useEffect(() => {
    if (!themeFeature) return;
    const active = getActivePlan();
    let plan: HomeGrowthFeatureInput | null = null;
    let prayer: HomeGrowthFeatureInput | null = null;
    if (active?.kind === 'prayer') {
      const day = getPlanDay(active.planId) || 1;
      prayer = {
        title: `第 ${day} 天`,
        detail: active.title,
        href: prayerTodayHref(active),
      };
    } else if (active) {
      const day = getPlanDay(active.planId) || 1;
      plan = {
        title: active.title,
        detail: `第 ${day} 天`,
        href: activePlanTodayHrefSync(active),
      };
    }
    const report = buildReport();
    setGrowthModel(
      buildHomeGrowthModel({
        todayMin: todayMinutes(),
        monthDays: report.monthDays,
        occupied: occupiedFromTodayPanel(todayPanel),
        plan,
        prayer,
        theme: themeFeature,
      }),
    );
    // 仅主题索引就绪时补一次；日常刷新由 refreshRail 负责
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally ignore todayPanel churn
  }, [themeFeature]);

  const paintLocalChrome = useCallback(() => {
    setUserName(getDisplayName());
  }, []);

  const refreshRail = useCallback(async (opts?: { fetchRemote?: boolean }) => {
    const fetchRemote = opts?.fetchRemote !== false;
    await timedPerf('home.refreshRail', async () => {
      type PlanCard = {
        title: string;
        sub: string;
        href: string;
        progressPct?: number;
        bookId?: string;
        chapter?: number;
      };
      type ResumeCard = {
        title: string;
        sub: string;
        href: string;
        bookId: string;
        chapter: number;
      };

      const report = buildReport();
      const suggest = nextFreeReadingSuggestion();
      const suggestInput = {
        title: suggest.title,
        sub: suggest.reason,
        href: suggest.href,
        bookId: bookIdFromReaderHref(suggest.href)?.bookId,
      };

      let prayerCard: { title: string; sub: string; href: string } | undefined;
      let planCard: PlanCard | undefined;
      const active = getActivePlan();
      if (active?.kind === 'prayer') {
        const day = getPlanDay(active.planId) || 1;
        prayerCard = {
          title: `第 ${day} 天`,
          sub: active.title,
          href: prayerTodayHref(active),
        };
      } else if (active) {
        const day = getPlanDay(active.planId) || 1;
        planCard = {
          title: active.title,
          sub: `第 ${day} 天`,
          href: activePlanTodayHrefSync(active),
        };
      }

      let resumeCard: ResumeCard | undefined;
      const last = getLastRead();
      if (last) {
        const name = bookIdToChineseName(last.bookId) || last.bookId;
        resumeCard = {
          title: `${name} ${last.chapter} 章`,
          sub: '',
          href: `/reader?book=${last.bookId}&chapter=${last.chapter}`,
          bookId: last.bookId,
          chapter: last.chapter,
        };
      }

      const cachedCampaigns = readCachedHomeCampaigns({ allowStale: true }) || undefined;
      const localGroup =
        lastGroupInputRef.current || buildHomeGroupRailInput([], null);
      const shelfTile = shelfTileFromLocal();

      // 本地先上屏；TTL 内跳过网络时沿用上次小组卡 + 活动缓存
      const localPanel = buildHomeTodayPanel({
        plan: planCard,
        resume: resumeCard,
        group: localGroup,
        prayer: prayerCard,
        explore: exploreSpotlightRef.current,
        suggest: suggestInput,
        shelf: shelfTile,
        campaigns: cachedCampaigns,
        ...panelLiveness(),
      });
      setTodayPanel(localPanel);
      setGrowthModel(
        buildHomeGrowthModel({
          todayMin: todayMinutes(),
          monthDays: report.monthDays,
          occupied: occupiedFromTodayPanel(localPanel),
          plan: planCard
            ? {
                title: planCard.title,
                detail: planCard.sub,
                href: planCard.href,
              }
            : null,
          prayer: prayerCard
            ? {
                title: prayerCard.title,
                detail: prayerCard.sub,
                href: prayerCard.href,
              }
            : null,
          theme: themeFeatureRef.current,
        }),
      );
      setSummaryFlash(true);
      window.setTimeout(() => setSummaryFlash(false), 420);

      if (!fetchRemote) return;

      setGroupErr(null);
      const planDay =
        active && active.kind !== 'prayer' ? getPlanDay(active.planId) || 1 : 1;

      const planMetaPromise =
        active && active.kind !== 'prayer'
          ? buildPlanReadingMeta(active, planDay).catch(() => null)
          : Promise.resolve(null);

      const socialPromise = Promise.all([api.myGroups(), api.discoverSummary()])
        .then(([groupsRes, summaryRes]) => {
          const groups = Array.isArray(groupsRes.groups) ? groupsRes.groups : [];
          const rail = buildHomeGroupRailInput(groups, summaryRes);
          return {
            rail,
            hasGroups: groups.length > 0,
          };
        })
        .catch((e) => {
          if (typeof navigator !== 'undefined' && navigator.onLine) {
            setGroupErr(errorMessage(e, '小组动态加载失败'));
          }
          const rail =
            lastGroupInputRef.current || buildHomeGroupRailInput([], null);
          return {
            rail,
            hasGroups: lastHadGroupsRef.current,
          };
        });

      // 运营卡改由 homeBootstrap.railCampaigns 写入缓存；此处不再打 /campaigns/home
      const [meta, social] = await Promise.all([
        planMetaPromise,
        socialPromise,
      ]);
      const groupCard = social.rail;

      if (meta && active && active.kind !== 'prayer') {
        const sess = getPlanSession(active.planId, planDay) ?? meta.session;
        const fullMeta = { ...meta, session: sess };
        const idx = resumeStepIndex(fullMeta);
        const step = meta.steps[idx] ?? meta.steps[0];
        const p = sessionProgress(meta.steps, sess.stepsDone);
        const pct =
          p.total > 0 ? Math.round((p.done / p.total) * 100) : undefined;
        if (pct != null && pct >= 100) markPlanDayDoneToday();
        planCard = {
          title: step.label,
          sub: `第 ${planDay} 天 · ${p.done}/${p.total} 段`,
          href: readerHref(fullMeta, idx),
          progressPct: pct,
          bookId: step.bookId,
          chapter: step.chapterStart,
        };
      }

      const nextCampaigns = readCachedHomeCampaigns({ allowStale: true }) || undefined;

      lastGroupInputRef.current = groupCard;
      lastHadGroupsRef.current = Boolean(social.hasGroups);
      lastRailNetAtRef.current = Date.now();

      const nextPanel = buildHomeTodayPanel({
        plan: planCard,
        resume: resumeCard,
        group: groupCard,
        prayer: prayerCard,
        explore: exploreSpotlightRef.current,
        campaigns: nextCampaigns,
        suggest: suggestInput,
        shelf: shelfTile,
        ...panelLiveness(),
      });
      setTodayPanel(nextPanel);
      setGrowthModel(
        buildHomeGrowthModel({
          todayMin: todayMinutes(),
          monthDays: report.monthDays,
          occupied: occupiedFromTodayPanel(nextPanel),
          plan: planCard
            ? {
                title: planCard.title,
                detail: planCard.sub,
                href: planCard.href,
              }
            : null,
          prayer: prayerCard
            ? {
                title: prayerCard.title,
                detail: prayerCard.sub,
                href: prayerCard.href,
              }
            : null,
          theme: themeFeatureRef.current,
        }),
      );
      setSummaryFlash(true);
      window.setTimeout(() => setSummaryFlash(false), 420);
    });
  }, [panelLiveness]);

  useEffect(() => {
    exploreSpotlightRef.current = exploreSpotlight;
    void refreshRail({ fetchRemote: false });
  }, [exploreSpotlight, refreshRail]);

  useEffect(() => {
    applyCachedCampaignsPaintRef.current = () => {
      void refreshRail({ fetchRemote: false });
    };
  }, [refreshRail]);

  const refreshHome = useCallback(
    async (opts?: { force?: boolean }) => {
      const force = Boolean(opts?.force);
      paintLocalChrome();

      const needRailNet = shouldFetchHomeNetwork(
        lastRailNetAtRef.current,
        HOME_RAIL_NET_TTL_MS,
        force,
      );
      const needBoot = shouldFetchHomeNetwork(
        lastBootstrapAtRef.current,
        HOME_BOOTSTRAP_TTL_MS,
        force,
      );

      await refreshRail({ fetchRemote: needRailNet });

      if (needBoot) {
        lastBootstrapAtRef.current = Date.now();
        reloadDailyContent();
      }
    },
    [paintLocalChrome, refreshRail, reloadDailyContent],
  );

  const onPullRefresh = useCallback(async () => {
    try {
      await refreshHome({ force: true });
      if (!reducedMotion) hapticSuccess();
      setPtrToast('已更新');
      window.setTimeout(() => setPtrToast(null), 1200);
    } catch (e) {
      setPtrToast(errorMessage(e, '刷新失败，请稍后再试'));
      window.setTimeout(() => setPtrToast(null), 2200);
      if (!reducedMotion) hapticLight();
    }
  }, [refreshHome, reducedMotion]);

  const homeRootRef = useRef<HTMLElement | null>(null);
  const ptrContentRef = useRef<HTMLDivElement | null>(null);
  const ptrIndicatorRef = useRef<HTMLDivElement | null>(null);
  const ptrLabelRef = useRef<HTMLSpanElement | null>(null);
  const endFooterRef = useRef<HTMLDivElement | null>(null);

  const { refreshing: ptrRefreshing } = useHomePullRefresh({
    enabled: homeAwake,
    reducedMotion,
    onRefresh: onPullRefresh,
    rootRef: homeRootRef,
    contentRef: ptrContentRef,
    indicatorRef: ptrIndicatorRef,
    labelRef: ptrLabelRef,
    endFooterRef,
  });

  const scheduleHomeRefresh = useCallback(
    (force = false) => {
      if (homeRefreshTimerRef.current != null) {
        window.clearTimeout(homeRefreshTimerRef.current);
      }
      homeRefreshTimerRef.current = window.setTimeout(() => {
        homeRefreshTimerRef.current = null;
        void refreshHome({ force });
      }, HOME_REFRESH_DEBOUNCE_MS);
    },
    [refreshHome],
  );

  useEffect(() => {
    if (!homeAwake) return;
    return watchChinaDayChange(() => {
      void refreshHome({ force: true });
    });
  }, [homeAwake, refreshHome]);

  useEffect(() => {
    if (!homeAwake) return;
    paintLocalChrome();
    if (!bibleWarmupOnceRef.current) {
      bibleWarmupOnceRef.current = true;
      void import('@/lib/bible_warmup').then((m) => m.scheduleBibleWarmup());
    }
    // 进入首页：立刻刷新；网络部分受 TTL 约束（首次 last*=0 会拉网）
    void refreshHome({ force: false });
    if (consumeHeroReturnToVerse()) {
      setHeroResetNonce((n) => n + 1);
    }

    const onForeground = () => {
      if (document.visibilityState !== 'visible') return;
      scheduleHomeRefresh(false);
    };
    document.addEventListener('visibilitychange', onForeground);
    window.addEventListener('focus', onForeground);

    const unsubSync = subscribeSyncState(() => {
      if (getSyncState() === 'synced') paintLocalChrome();
    });
    const unsubData = subscribeLocalDataChanged(() => paintLocalChrome());

    return () => {
      document.removeEventListener('visibilitychange', onForeground);
      window.removeEventListener('focus', onForeground);
      unsubSync();
      unsubData();
      if (homeRefreshTimerRef.current != null) {
        window.clearTimeout(homeRefreshTimerRef.current);
        homeRefreshTimerRef.current = null;
      }
    };
  }, [homeAwake, paintLocalChrome, refreshHome, scheduleHomeRefresh]);

  const openVerseWallpaper = () => {
    if (!dv?.text) return;
    setVerseFull(true);
  };

  const openDailyVerseReader = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (!dv) return;
      const href = dailyVerseReaderHref(dv);
      if (!href) return;
      go(href);
    },
    [dv, go],
  );

  const toggleLike = useCallback(async () => {
    if (likeBusy || !dv?.day) return;
    const verseDay = dv.day;
    const prevLiked = liked;
    const prevCount = likeCount;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));
    likeBusyRef.current = true;
    engagementGenRef.current += 1;
    setLikeBusy(true);
    setLikeErr(null);
    setLiked(nextLiked);
    setLikeCount(nextCount);
    likedRef.current = nextLiked;
    likeCountRef.current = nextCount;
    writeLocalDailyVerseLike(verseDay, nextLiked);
    if (nextLiked && !reducedMotion) {
      setLikePop(true);
      window.setTimeout(() => setLikePop(false), 380);
      hapticLight();
    }
    try {
      const r = await homeApi.toggleDailyVerseLike(verseDay);
      // 以 toggle 响应为准；若字段缺失则保留乐观更新
      const syncedLiked = typeof r.liked === 'boolean' ? r.liked : nextLiked;
      const syncedCount =
        typeof r.likes_count === 'number' ? r.likes_count : nextCount;
      engagementGenRef.current += 1;
      setLiked(syncedLiked);
      setLikeCount(syncedCount);
      likedRef.current = syncedLiked;
      likeCountRef.current = syncedCount;
      writeLocalDailyVerseLike(verseDay, syncedLiked);
      const snap = readCachedDailyVerse();
      if (snap && snap.day === verseDay) {
        writeCachedDailyVerse({
          ...snap,
          liked: syncedLiked,
          likes_count: syncedCount,
        });
      }
      if (syncedLiked) {
        void import('@/lib/product_events').then((m) =>
          m.trackProductEvent('daily_verse_like', {
            props: { day: verseDay },
            oncePerDay: true,
            onceSalt: String(verseDay),
          }),
        );
      }
    } catch (e) {
      engagementGenRef.current += 1;
      setLiked(prevLiked);
      setLikeCount(prevCount);
      likedRef.current = prevLiked;
      likeCountRef.current = prevCount;
      writeLocalDailyVerseLike(verseDay, prevLiked);
      setLikeErr(errorMessage(e, '暂时无法点赞，请稍后再试'));
    } finally {
      likeBusyRef.current = false;
      setLikeBusy(false);
    }
  }, [likeBusy, dv, liked, likeCount, reducedMotion]);

  useEffect(() => {
    if (!homeAwake) return;
    setGreeting(homeGreeting());

    let staggerTimer: number | undefined;
    let cancelled = false;

    const playStagger = () => {
      if (cancelled) return;
      if (shouldPlayHomeStagger() && !reducedMotion) {
        setStaggerEnter(true);
        staggerTimer = window.setTimeout(
          () => setStaggerEnter(false),
          peiaiStaggerDurationMs(homeStaggerMaxIndex),
        );
      }
    };

    const pendingSplash = document.documentElement.classList.contains('peiai-splash-pending');
    let unsubSplash: (() => void) | undefined;
    if (hasBrandSplashDone() || !pendingSplash) {
      playStagger();
    } else {
      unsubSplash = subscribeBrandSplashDone(playStagger);
    }

    if (consumeCheckinFlash()) {
      setGroupFlash(true);
      window.setTimeout(() => setGroupFlash(false), 1200);
    }
    if (isPlanDayDoneToday() && consumePlanDoneHomeHaptic() && !reducedMotion) {
      hapticSuccess();
    }

    return () => {
      cancelled = true;
      unsubSplash?.();
      if (staggerTimer != null) window.clearTimeout(staggerTimer);
    };
  }, [homeAwake, reducedMotion, homeStaggerMaxIndex]);

  useEffect(() => {
    if (!homeAwake || !dv?.day || !dv?.text) return;
    void import('@/lib/product_events').then((m) =>
      m.trackProductEvent('daily_verse_view', {
        props: { day: dv.day },
        oncePerDay: true,
        onceSalt: String(dv.day),
      }),
    );
  }, [homeAwake, dv?.day, dv?.text]);

  const applyReactStats = useCallback(
    (next: {
      my_react: DailyVerseReactPreset | null;
      reacts_count: number;
      top_presets: DailyVerseReactTopPreset[];
    }) => {
      engagementGenRef.current += 1;
      setMyReact(next.my_react);
      setReactCount(next.reacts_count);
      setTopPresets(next.top_presets);
      setReactErr(null);
      const snap = readCachedDailyVerse();
      if (snap && snap.day === dv?.day) {
        writeCachedDailyVerse({
          ...snap,
          my_react: next.my_react,
          reacts_count: next.reacts_count,
          top_presets: next.top_presets,
        });
      }
    },
    [dv?.day],
  );

  const shareDailyVerse = useCallback(async () => {
    if (!dv?.text) return;
    try {
      const result = await (await import('@/lib/daily_verse_share')).shareDailyVerseCard({
        ref: dv.ref || '每日经文',
        text: dv.text,
        day: dv.day,
        versionLabel: '和合本',
      });
      if (result === 'cancelled') return;
      if (result === 'failed') {
        setShareToast('暂时无法分享');
        window.setTimeout(() => setShareToast(null), 2200);
        return;
      }
      if (result === 'shared' || result === 'copied' || result === 'downloaded') {
        try {
          const r = await homeApi.recordDailyVerseShare(dv.day);
          if (typeof r.shares_count === 'number') {
            setDv((prev) => (prev ? { ...prev, shares_count: r.shares_count } : prev));
            const snap = readCachedDailyVerse();
            if (snap && snap.day === dv.day) {
              writeCachedDailyVerse({ ...snap, shares_count: r.shares_count });
            }
          }
        } catch {
          /* ignore */
        }
      }
      if (result === 'copied') {
        setShareToast('已复制文案与链接');
        window.setTimeout(() => setShareToast(null), 2200);
      } else if (result === 'downloaded') {
        setShareToast('已保存经文卡片');
        window.setTimeout(() => setShareToast(null), 2200);
      }
    } catch (e) {
      setShareToast(errorMessage(e, '暂时无法分享'));
      window.setTimeout(() => setShareToast(null), 2200);
    }
  }, [dv]);

  return (
    <main
      ref={homeRootRef}
      className={`container home-page${ptrRefreshing ? ' is-ptr-refreshing' : ''}`}
    >
      <div
        ref={ptrIndicatorRef}
        className="home-ptr-indicator"
        aria-hidden={!ptrRefreshing}
      >
        <span ref={ptrLabelRef} className={`home-ptr-label${ptrRefreshing ? ' is-busy' : ''}`} />
      </div>
      <div
        ref={ptrContentRef}
        className={`home-ptr-content${staggerEnter ? ' home-stagger-enter' : ''}`}
      >
      <header className="greet home-greet-header">
        <HomeGreetStreak greeting={greeting} userName={userName} />
        <div className="greet-actions">
          <button
            type="button"
            aria-label="搜索"
            className="icon-btn"
            {...shellTapProps({ onTap: () => go('/search'), softRecover: true })}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4-4" />
            </svg>
          </button>
          <button
            ref={plusBtnRef}
            type="button"
            aria-label="添加"
            aria-expanded={plusOpen}
            className={`icon-btn icon-btn-fill${plusOpen ? ' is-open' : ''}`}
            {...shellTapProps({
              onTap: openPlusMenu,
              softRecover: true,
            })}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      </header>

      {seasonal[0] && !hideSeasonalForCampaign && !seasonalDismissed ? (
        <div
          className={[
            'card row-card home-list-row home-list-row-wrap seasonal-card seasonal-card-pulse',
            staggerEnter ? 'home-stagger-item' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={
            staggerEnter
              ? ({ '--stagger-i': homeStagger.seasonal } as CSSProperties)
              : undefined
          }
        >
          <button
            type="button"
            className="seasonal-card-open"
            onClick={() => go(seasonal[0].href)}
          >
            <span className="pill pill-active">{seasonal[0].badge}</span>
            <span className="home-list-main">
              <strong>{seasonal[0].title}</strong>
              <span className="muted home-list-sub">{seasonal[0].subtitle}</span>
            </span>
            <span className="muted home-list-chevron">›</span>
          </button>
          <button
            type="button"
            className="seasonal-card-close"
            aria-label="关闭今天的节日提醒"
            onClick={() => {
              dismissSeasonalBanner(seasonal[0].id);
              setSeasonalDismissedId(seasonal[0].id);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      ) : null}

      {showHomeSkeleton ? <HomeSkeleton /> : null}

      {!showHomeSkeleton ? (
      <div {...peiaiStaggerProps(homeStagger.hero, staggerEnter)}>
      <HomeHeroCarousel
        verseSlide={(
      <div
        className={`card card-3 hero-verse${heroArtReady ? ' hero-verse-has-art' : ' hero-verse-plain'}${heroIllustration && !heroArtReady ? ' hero-verse-art-loading' : ''} ${heroThemeClass(dv?.theme)}`}
        aria-label={dv?.ref ? `欣赏 ${dv.ref}` : '每日经文'}
        onClick={openVerseWallpaper}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className={`hero-scene${heroArtReady ? ' hero-scene-has-art' : ''}`}
          aria-hidden
        >
          {heroIllustration ? (
            <WallpaperBg
              src={heroIllustration}
              className="hero-scene-img"
              fetchPriority="high"
              onReady={() => setHeroArtReady(true)}
              onFail={() => setHeroArtReady(false)}
            />
          ) : null}
        </div>
        <div className="hero-inner hero-inner-split">
          <span className="hero-kicker hero-kicker-corner">每日经文</span>
          <div className="hero-main">
          {err ? (
            <>
              <p className="verse-text">内容加载失败</p>
              <button
                type="button"
                className="text-link"
                style={{ marginTop: 8, fontSize: 13 }}
                onClick={(e) => { e.stopPropagation(); loadHomeBootstrap(); }}
              >
                点击重试
              </button>
            </>
          ) : (
            <button
              type="button"
              className="hero-main-read"
              disabled={!dv || !dailyVerseReaderHref(dv)}
              aria-label={dv?.ref ? `阅读 ${dv.ref}` : '阅读今日经文'}
              onClick={openDailyVerseReader}
            >
              {dv?.ref ? <p className="hero-ref">{dv.ref}</p> : null}
              <p className="verse-text">
                {dv
                  ? formatDailyVerseQuote(dv.text)
                  : dvLoading
                    ? '加载中…'
                    : '暂无经文'}
              </p>
            </button>
          )}
          </div>
          <div className="hero-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`hero-action hero-like${liked ? ' hero-like-active' : ''}${likePop ? ' hero-like-pop' : ''}`}
              disabled={likeBusy || !dv?.day}
              aria-pressed={liked}
              aria-label={liked ? '取消点赞' : '点赞'}
              onClick={async (e) => {
                e.stopPropagation();
                await toggleLike();
              }}
            >
              {liked ? (
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="hero-action-icon">
                  <path
                    fill="currentColor"
                    d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                  />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden
                  className="hero-action-icon"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              )}
              {likeCount > 0 ? <span>{likeCount.toLocaleString()}</span> : null}
            </button>
            <button
              type="button"
              className={`hero-action hero-react${myReact ? ' hero-react-active' : ''}`}
              disabled={!dv?.day}
              aria-pressed={!!myReact}
              aria-label={myReact ? `我的回应：${myReact.label}` : '回应今日经文'}
              onClick={(e) => {
                e.stopPropagation();
                setReactErr(null);
                setReactSheetOpen(true);
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden
                className="hero-action-icon"
                fill={myReact ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              {reactCount > 0 ? <span>{reactCount.toLocaleString()}</span> : null}
            </button>
            <button
              type="button"
              className="hero-action hero-xiaoai"
              disabled={!dv?.ref}
              aria-label={dv?.ref ? `用小爱解读今日经文：${dv.ref}` : '用小爱解读今日经文'}
              onClick={(e) => {
                e.stopPropagation();
                if (!dv?.ref) return;
                navigateToAssistant(dv.ref, {
                  question: `请简要解读今天这节经文（${dv.ref}），先抓住核心信息，再给一点今日应用。`,
                  scene: 'verse_full',
                  surface: 'home_daily_verse',
                  autoSend: true,
                });
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden
                className="hero-action-icon"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3l1.09 3.35L16.5 7.5l-3.41 1.15L12 12l-1.09-3.35L7.5 7.5l3.41-1.15L12 3z" />
                <path d="M18.5 13l.7 2.15L21.5 16l-2.3.75L18.5 19l-.7-2.25L15.5 16l2.3-.85L18.5 13z" />
                <path d="M5.5 14l.55 1.7L7.8 16.5l-1.75.55L5.5 18.8l-.55-1.75L3.2 16.5l1.75-.8L5.5 14z" />
              </svg>
            </button>
            <button
              type="button"
              className="hero-action hero-share"
              disabled={!dv?.text}
              aria-label="分享今日经文"
              onClick={(e) => {
                e.stopPropagation();
                void shareDailyVerse();
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden
                className="hero-action-icon"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="M8.59 13.51 15.42 17.49M15.41 6.51 8.59 10.49" />
              </svg>
              {(dv?.shares_count ?? 0) > 0 ? (
                <span>{(dv?.shares_count ?? 0).toLocaleString()}</span>
              ) : null}
            </button>
            {(likeErr || reactErr) && (
              <p className="muted hero-actions-err" role="alert">
                {likeErr || reactErr}
              </p>
            )}
            {shareToast ? (
              <p className="muted hero-actions-err" role="status">
                {shareToast}
              </p>
            ) : null}
          </div>
        </div>
      </div>
        )}
        campaign={heroBCampaign}
        campaignReady={heroBCampaignReady}
        bootstrapReady={bootstrapReady}
        resetToVerseNonce={heroResetNonce}
      />
      </div>
      ) : null}

      {reactSheetOpen && dv?.day ? (
        <DailyVerseReactSheet
          day={dv.day}
          myReact={myReact}
          reactsCount={reactCount}
          topPresets={topPresets}
          onClose={() => setReactSheetOpen(false)}
          onChanged={applyReactStats}
        />
      ) : null}

      {!showHomeSkeleton && todayPanel ? (
        <HomeTodayPanel
          panel={todayPanel}
          groupFlash={groupFlash}
          staggerEnter={staggerEnter}
          staggerIndex={homeStagger.today}
        />
      ) : null}
      {groupErr ? (
        <div className="home-stack home-stack-rail" style={{ marginTop: 10 }}>
          <ErrorBanner message={groupErr} onRetry={() => void refreshHome({ force: true })} />
        </div>
      ) : null}

      <HomeOnboardingBanner
        staggerEnter={staggerEnter}
        staggerIndex={homeStagger.onboarding}
      />

      {!showHomeSkeleton && growthModel ? (
        <HomeGrowthStack
          model={growthModel}
          onGo={go}
          reducedMotion={reducedMotion}
          endFooterRef={endFooterRef}
          summaryFlash={summaryFlash}
          staggerEnter={staggerEnter}
          growthStaggerStart={homeStagger.growth}
        />
      ) : null}

      {ptrToast ? (
        <p className="home-ptr-toast" role="status">
          {ptrToast}
        </p>
      ) : null}
      </div>

      <PlusMenu anchorRef={plusBtnRef} open={plusOpen} onClose={closePlusMenu} />

      {verseFull && dv ? (
        <DailyVerseWallpaper
          dv={dv}
          backgroundUrl={dailyVerseWallpaperUrl(dv.day, 'full')}
          onClose={() => setVerseFull(false)}
          liked={liked}
          likeCount={likeCount}
          likeBusy={likeBusy}
          onToggleLike={() => void toggleLike()}
          myReact={myReact}
          reactCount={reactCount}
          onOpenReact={() => {
            setReactErr(null);
            setReactSheetOpen(true);
          }}
          onAskXiaoAi={() => {
            if (!dv.ref) return;
            setVerseFull(false);
            navigateToAssistant(dv.ref, {
              question: `请简要解读今天这节经文（${dv.ref}），先抓住核心信息，再给一点今日应用。`,
              scene: 'verse_full',
              surface: 'home_daily_verse',
              autoSend: true,
            });
          }}
          onShare={() => void shareDailyVerse()}
        />
      ) : null}
    </main>
  );
}
