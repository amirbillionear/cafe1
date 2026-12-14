import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Minus, ArrowLeft, Check } from 'lucide-react';
import {
  cacheVideoToMemory,
  getCachedVideoBlobUrl,
  tryGetDiskCachedVideoBlobUrl,
} from './assetCache';
import { CAFE_CATEGORIES, SLIDES, formatToman, type SlideSpec } from './slides';

type OverlayKind = 'cart' | 'search' | 'learn' | 'menu' | null;

// Pure GPU-compositor WAAPI slide switch timings
const TRANSITION_MS = 920;
const DISSOLVE_MS = 740;
const OUT_MS = 680;
const OUT_DIST = 1040;
const IN_DIST = 540;
const IN_ART_RATIO = 0.52;
const AUTOPLAY_MS = 4500;
const STEP_COOLDOWN_MS = 820;
const STEP_QUEUE_MAX_AGE_MS = 1400;

interface ActiveTransition {
  oldIdx: number;
  newIdx: number;
  anims: Animation[];
  navTimer: number;
  endTimer: number;
  copyGhost: HTMLElement | null;
}

interface CatalogItem {
  id: string;
  name: string;
  subtitle: string;
  priceToman: number;
  slideIdx?: number;
}

export default function App() {
  const heroRef = useRef<HTMLElement | null>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const mvRefs = useRef<(HTMLDivElement | null)[]>([]);
  const plateRefs = useRef<(HTMLImageElement | null)[]>([]);
  const preImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const vidBoxRefs = useRef<(HTMLDivElement | null)[]>([]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const copyGhostRefs = useRef<(HTMLElement | null)[]>([null, null, null]);
  const dashRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const cartRef = useRef<HTMLAnchorElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);

  const curRef = useRef(0);
  const uRef = useRef(1);
  const reducedMotionRef = useRef(false);
  const transitionRef = useRef<ActiveTransition | null>(null);
  const autoplayTimerRef = useRef<number | null>(null);
  const cacheWarmStartedRef = useRef(false);
  const clipActiveRef = useRef<boolean[]>([false, false, false]);
  const clipEndedRef = useRef<boolean[]>([false, false, false]);

  const lastStepAtRef = useRef(-Infinity);
  const queuedStepRef = useRef<{ dir: 1 | -1; at: number } | null>(null);
  const queueTimerRef = useRef<number | null>(null);
  const wheelStateRef = useRef<{
    deltas: number[];
    lastAt: number;
    lastDir: number;
    armed: boolean;
  }>({ deltas: [], lastAt: 0, lastDir: 0, armed: true });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [activeDash, setActiveDash] = useState(0);
  const [cartCounts, setCartCounts] = useState<Record<string, number>>({});
  const [overlay, setOverlay] = useState<OverlayKind>(null);
  const [activeCategoryId, setActiveCategoryId] = useState<string>(CAFE_CATEGORIES[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [checkoutDone, setCheckoutDone] = useState(false);

  const overlayOpenRef = useRef(false);
  useEffect(() => {
    overlayOpenRef.current = overlay !== null;
  }, [overlay]);

  const catalogItems = useMemo<CatalogItem[]>(() => {
    const map = new Map<string, CatalogItem>();
    for (const s of SLIDES) {
      map.set(s.id, {
        id: s.id,
        name: `کُلد برو ${s.name}`,
        subtitle: `${s.packLabel} · ${s.pill}`,
        priceToman: s.priceToman,
        slideIdx: SLIDES.findIndex((item) => item.id === s.id),
      });
    }
    for (const cat of CAFE_CATEGORIES) {
      for (const item of cat.items) {
        if (!map.has(item.id)) {
          map.set(item.id, {
            id: item.id,
            name: item.name,
            subtitle: `${cat.label} · ${item.description}`,
            priceToman: item.priceToman,
            slideIdx: item.slideIdx,
          });
        }
      }
    }
    return Array.from(map.values());
  }, []);

  const totalCartCount = useMemo(
    () => Object.values(cartCounts).reduce((sum, n) => sum + n, 0),
    [cartCounts]
  );
  const prevCartCountRef = useRef(0);

  const slideStyles = useMemo(
    () =>
      SLIDES.map(
        (s) =>
          ({
            '--stage': s.colors.stage,
            '--ink': s.colors.ink,
            '--muted': s.colors.muted,
            '--pill': s.colors.pill,
            '--fill': s.colors.fill,
            '--fillInk': s.colors.fillInk,
            '--line': s.colors.line,
            '--lineInk': s.colors.lineInk,
          }) as React.CSSProperties
      ),
    []
  );

  const vidStyles = useMemo(
    () =>
      SLIDES.map(
        (s) =>
          ({
            '--vy': s.vy,
            '--vs': s.vs,
          }) as React.CSSProperties
      ),
    []
  );

  const fit = useCallback(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const sm = W <= 820 || H > W;

    hero.classList.toggle('sm', sm);

    let u: number;
    let ox: number;
    let oy: number;
    let nu: number;

    if (!sm) {
      const contain = Math.min(W / 1440, H / 900);
      const cover = Math.max(W / 1440, H / 900);
      nu = Math.min(W / 1440, Math.max(H / 900, 0.8));
      u = Math.min(cover, contain * 1.12, (H - 68 * nu) / 790);
      ox = (W - 1440 * u) / 2;
      oy = Math.min((H - 900 * u) / 2, H - 870 * u);
    } else {
      const navH = 64;
      const dashH = 64;
      let copyH = 240;
      for (const copyEl of copyRefs.current) {
        if (copyEl) {
          copyH = Math.max(copyH, copyEl.offsetHeight);
        }
      }
      u = Math.min(W / 600, (H - navH - dashH - copyH - 8) / 425);
      ox = W / 2 - 728 * u;
      oy = navH + Math.max(0, (H - navH - dashH - (425 * u + copyH)) / 2) - 80 * u;
      nu = Math.max(0.62, Math.min(W / 760, 1));
    }

    uRef.current = u;
    hero.style.setProperty('--u', `${u}px`);
    hero.style.setProperty('--ox', `${ox}px`);
    hero.style.setProperty('--oy', `${oy}px`);
    hero.style.setProperty('--nu', `${nu}px`);
    hero.classList.toggle('gx', ox > 0.5);
    hero.classList.toggle('gy', oy > 0.5);
  }, []);

  const setSlideActiveAttrs = useCallback((idx: number, active: boolean) => {
    const s = slideRefs.current[idx] as (HTMLElement & { inert: boolean }) | null;
    if (!s) return;
    s.inert = !active;
    if (active) {
      s.removeAttribute('aria-hidden');
    } else {
      s.setAttribute('aria-hidden', 'true');
    }
  }, []);

  const syncDashDom = useCallback((activeIdx: number) => {
    for (let i = 0; i < SLIDES.length; i++) {
      const d = dashRefs.current[i];
      if (d) d.setAttribute('aria-selected', String(i === activeIdx));
    }
  }, []);

  const ensureCopyGhost = useCallback((idx: number): HTMLElement | null => {
    const existing = copyGhostRefs.current[idx];
    if (existing) return existing;
    const slide = slideRefs.current[idx];
    const copy = copyRefs.current[idx];
    if (!slide || !copy) return null;

    const clone = copy.cloneNode(true) as HTMLElement;
    clone.classList.add('ghost');
    clone.setAttribute('aria-hidden', 'true');
    (clone as HTMLElement & { inert: boolean }).inert = true;
    clone.style.opacity = '0';
    clone.querySelectorAll('[alt]').forEach((el) => el.setAttribute('alt', ''));
    clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
    slide.appendChild(clone);
    copyGhostRefs.current[idx] = clone;
    return clone;
  }, []);

  const stopClip = useCallback((idx: number) => {
    clipActiveRef.current[idx] = false;
    clipEndedRef.current[idx] = false;
    const vidBox = vidBoxRefs.current[idx];
    const video = videoRefs.current[idx];
    if (video) {
      video.pause();
      video.classList.remove('on');
    }
    if (vidBox) {
      vidBox.classList.remove('on');
    }
  }, []);

  const showBeforeStill = useCallback((idx: number) => {
    if (reducedMotionRef.current) return;
    const vidBox = vidBoxRefs.current[idx];
    const video = videoRefs.current[idx];
    if (vidBox) vidBox.classList.add('on');
    if (video) video.classList.remove('on');
  }, []);

  const warmAllAssetsInCache = useCallback(() => {
    if (cacheWarmStartedRef.current) return;
    cacheWarmStartedRef.current = true;

    const scheduleIdle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback
        : (cb: () => void) => window.setTimeout(cb, 120);

    scheduleIdle(() => {
      ensureCopyGhost(0);
      ensureCopyGhost(1);
      ensureCopyGhost(2);
    });

    // Decode all plate and before-still <img> elements currently in the DOM
    void Promise.allSettled([
      ...plateRefs.current.map((img) => (img?.decode ? img.decode().catch(() => {}) : Promise.resolve())),
      ...preImgRefs.current.map((img) => (img?.decode ? img.decode().catch(() => {}) : Promise.resolve())),
    ]);

    // Pre-fetch videos into CacheStorage + RAM Blob URLs and pre-bind idle slides so switches never demux mid-animation
    void (async () => {
      for (let i = 0; i < SLIDES.length; i++) {
        const blobUrl = await cacheVideoToMemory(SLIDES[i].videoUrl);
        const video = videoRefs.current[i];
        if (
          video &&
          blobUrl.startsWith('blob:') &&
          curRef.current !== i &&
          !clipActiveRef.current[i] &&
          video.src !== blobUrl
        ) {
          video.src = blobUrl;
          video.preload = 'auto';
          video.load();
        }
      }
    })();
  }, [ensureCopyGhost]);

  const startClip = useCallback(
    (idx: number) => {
      if (reducedMotionRef.current) return;
      const vidBox = vidBoxRefs.current[idx];
      const video = videoRefs.current[idx];
      if (!vidBox || !video) return;

      clipActiveRef.current[idx] = true;
      clipEndedRef.current[idx] = false;

      const cachedBlob = getCachedVideoBlobUrl(SLIDES[idx].videoUrl);
      if (cachedBlob && video.src !== cachedBlob) {
        video.src = cachedBlob;
      }

      vidBox.classList.add('on');
      video.classList.remove('on');
      try {
        video.currentTime = 0;
      } catch {
        // ignore if metadata not ready
      }
      video.defaultPlaybackRate = 1.5;
      video.playbackRate = 1.5;

      let frameShown = false;
      const revealVideo = () => {
        if (frameShown || !clipActiveRef.current[idx]) return;
        frameShown = true;
        video.classList.add('on');
      };

      const videoAny = video as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: () => void) => number;
      };

      if (typeof videoAny.requestVideoFrameCallback === 'function') {
        videoAny.requestVideoFrameCallback(() => revealVideo());
      }

      const onPlaying = () => {
        if (typeof videoAny.requestVideoFrameCallback !== 'function') {
          revealVideo();
        } else {
          window.setTimeout(revealVideo, 48);
        }
        warmAllAssetsInCache();
      };

      video.addEventListener('playing', onPlaying, { once: true });
      video.onended = () => {
        if (clipActiveRef.current[idx]) {
          clipEndedRef.current[idx] = true;
        }
      };

      video.play().catch(() => {
        // Fallback if autoplay blocked
      });
    },
    [warmAllAssetsInCache]
  );

  const readTranslateX = (el: HTMLElement | null): number => {
    if (!el) return 0;
    const t = getComputedStyle(el).transform;
    if (!t || t === 'none') return 0;
    try {
      return new DOMMatrix(t).m41;
    } catch {
      return 0;
    }
  };

  const finishTransition = useCallback(
    (commitToEnd: boolean) => {
      const tr = transitionRef.current;
      if (!tr) return;
      transitionRef.current = null;
      window.clearTimeout(tr.navTimer);
      window.clearTimeout(tr.endTimer);

      const { oldIdx, newIdx, anims, copyGhost } = tr;
      for (const a of anims) {
        a.cancel();
      }
      if (copyGhost) {
        copyGhost.style.opacity = '0';
        copyGhost.style.transform = '';
      }

      const oldSlide = slideRefs.current[oldIdx];
      const newSlide = slideRefs.current[newIdx];
      const oldMv = mvRefs.current[oldIdx];
      const oldCopy = copyRefs.current[oldIdx];
      const newMv = mvRefs.current[newIdx];
      const newCopy = copyRefs.current[newIdx];

      if (oldMv) oldMv.style.transform = '';
      if (oldCopy) oldCopy.style.transform = '';
      if (newMv) newMv.style.transform = '';
      if (newCopy) newCopy.style.transform = '';

      if (commitToEnd) {
        if (oldSlide) {
          oldSlide.classList.remove('is-on');
          oldSlide.style.opacity = '0';
          oldSlide.style.zIndex = '0';
          oldSlide.style.pointerEvents = 'none';
          oldSlide.style.willChange = '';
          setSlideActiveAttrs(oldIdx, false);
        }
        if (newSlide) {
          newSlide.classList.add('is-on');
          newSlide.style.opacity = '1';
          newSlide.style.zIndex = '2';
          newSlide.style.pointerEvents = 'auto';
          newSlide.style.willChange = '';
          setSlideActiveAttrs(newIdx, true);
        }
        stopClip(oldIdx);
        heroRef.current?.style.setProperty('--navInk', SLIDES[newIdx].colors.navInk);
        syncDashDom(newIdx);
        setActiveDash(newIdx);
        // Start video AFTER transition settles so the slide motion is 100% lag-free
        startClip(newIdx);
      } else {
        stopClip(oldIdx);
      }
    },
    [setSlideActiveAttrs, startClip, stopClip, syncDashDom]
  );

  const resetAutoplay = useCallback(() => {
    if (autoplayTimerRef.current !== null) {
      window.clearTimeout(autoplayTimerRef.current);
      autoplayTimerRef.current = null;
    }
    if (reducedMotionRef.current || document.hidden || overlayOpenRef.current) return;
    autoplayTimerRef.current = window.setTimeout(() => {
      goRef.current((curRef.current + 1) % SLIDES.length, 1);
    }, AUTOPLAY_MS);
  }, []);

  const go = useCallback(
    (targetIdx: number, explicitDir?: 1 | -1) => {
      const n = SLIDES.length;
      const nextIdx = ((targetIdx % n) + n) % n;
      const prevIdx = curRef.current;

      if (nextIdx === prevIdx) {
        resetAutoplay();
        return;
      }

      const dir: 1 | -1 = explicitDir ?? (nextIdx < prevIdx ? -1 : 1);

      if (reducedMotionRef.current) {
        if (transitionRef.current) finishTransition(true);
        for (let i = 0; i < n; i++) {
          const s = slideRefs.current[i];
          if (!s) continue;
          const active = i === nextIdx;
          s.classList.toggle('is-on', active);
          s.style.opacity = active ? '1' : '0';
          s.style.zIndex = active ? '2' : '0';
          s.style.pointerEvents = active ? 'auto' : 'none';
          setSlideActiveAttrs(i, active);
          stopClip(i);
        }
        curRef.current = nextIdx;
        heroRef.current?.style.setProperty('--navInk', SLIDES[nextIdx].colors.navInk);
        syncDashDom(nextIdx);
        setActiveDash(nextIdx);
        return;
      }

      // Capture interrupted incoming slide position seamlessly before cancelling WAAPI
      let carryCopyPx = 0;
      let carryMvPx = 0;
      if (transitionRef.current) {
        carryCopyPx = readTranslateX(copyRefs.current[prevIdx]);
        carryMvPx = readTranslateX(mvRefs.current[prevIdx]);
        finishTransition(false);
      }

      for (let i = 0; i < n; i++) {
        const s = slideRefs.current[i];
        if (!s) continue;
        if (i !== prevIdx && i !== nextIdx) {
          s.classList.remove('is-on');
          s.style.opacity = '0';
          s.style.zIndex = '0';
          s.style.pointerEvents = 'none';
          s.style.willChange = '';
          setSlideActiveAttrs(i, false);
          stopClip(i);
        }
      }

      curRef.current = nextIdx;

      const oldSlide = slideRefs.current[prevIdx];
      const newSlide = slideRefs.current[nextIdx];
      const oldMv = mvRefs.current[prevIdx];
      const oldCopy = copyRefs.current[prevIdx];
      const newMv = mvRefs.current[nextIdx];
      const newCopy = copyRefs.current[nextIdx];
      const newCopyGhost = ensureCopyGhost(nextIdx);

      // Pause outgoing clip immediately so zero video frames compete with the transition
      const oldVideo = videoRefs.current[prevIdx];
      if (oldVideo && !oldVideo.paused) oldVideo.pause();

      showBeforeStill(nextIdx);

      if (oldSlide) {
        oldSlide.classList.remove('is-on');
        oldSlide.style.opacity = '1';
        oldSlide.style.zIndex = '1';
        oldSlide.style.pointerEvents = 'none';
        setSlideActiveAttrs(prevIdx, false);
      }
      if (newSlide) {
        newSlide.classList.add('is-on');
        newSlide.style.opacity = '0';
        newSlide.style.zIndex = '2';
        newSlide.style.pointerEvents = 'auto';
        newSlide.style.willChange = 'opacity';
        setSlideActiveAttrs(nextIdx, true);
      }

      const u = uRef.current;
      const outPx = dir * -OUT_DIST * u;
      const inCopyPx = dir * IN_DIST * u;
      const inMvPx = inCopyPx * IN_ART_RATIO;

      const anims: Animation[] = [];

      // 1. Outgoing smooth accelerating sweep (GPU compositor)
      if (oldMv) {
        anims.push(
          oldMv.animate(
            [
              { transform: `translate3d(${carryMvPx}px, 0, 0)` },
              { transform: `translate3d(${outPx * 0.85 + carryMvPx}px, 0, 0)` },
            ],
            {
              duration: OUT_MS,
              easing: 'cubic-bezier(0.45, 0.04, 0.82, 0.58)',
              fill: 'forwards',
            }
          )
        );
      }
      if (oldCopy) {
        anims.push(
          oldCopy.animate(
            [
              { transform: `translate3d(${carryCopyPx}px, 0, 0)`, opacity: 1 },
              {
                transform: `translate3d(${outPx * 1.12 + carryCopyPx}px, 0, 0)`,
                opacity: 0.2,
              },
            ],
            {
              duration: OUT_MS,
              easing: 'cubic-bezier(0.45, 0.04, 0.82, 0.58)',
              fill: 'forwards',
            }
          )
        );
      }

      // 2. Stage opacity cross-dissolve (GPU compositor)
      if (newSlide) {
        anims.push(
          newSlide.animate(
            [
              { opacity: 0, offset: 0 },
              { opacity: 0.02, offset: 0.08 },
              { opacity: 0.9, offset: 0.65 },
              { opacity: 1, offset: 1 },
            ],
            {
              duration: DISSOLVE_MS,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'forwards',
            }
          )
        );
      }

      // 3. Incoming silky exponential glide-in with subtle parallax (GPU compositor)
      if (newMv) {
        anims.push(
          newMv.animate(
            [
              { transform: `translate3d(${inMvPx}px, 0, 0)` },
              { transform: 'translate3d(0px, 0, 0)' },
            ],
            {
              duration: TRANSITION_MS,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              fill: 'forwards',
            }
          )
        );
      }
      if (newCopy) {
        anims.push(
          newCopy.animate(
            [
              { transform: `translate3d(${inCopyPx}px, 0, 0)` },
              { transform: 'translate3d(0px, 0, 0)' },
            ],
            {
              duration: TRANSITION_MS,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              fill: 'forwards',
            }
          )
        );
      }
      if (newCopyGhost) {
        anims.push(
          newCopyGhost.animate(
            [
              { transform: `translate3d(${inCopyPx * 1.07}px, 0, 0)`, opacity: 0 },
              { transform: `translate3d(${inCopyPx * 0.42}px, 0, 0)`, opacity: 0.24, offset: 0.22 },
              { transform: 'translate3d(0px, 0, 0)', opacity: 0, offset: 0.72 },
              { transform: 'translate3d(0px, 0, 0)', opacity: 0, offset: 1 },
            ],
            {
              duration: TRANSITION_MS,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              fill: 'forwards',
            }
          )
        );
      }

      const navTimer = window.setTimeout(() => {
        heroRef.current?.style.setProperty('--navInk', SLIDES[nextIdx].colors.navInk);
        syncDashDom(nextIdx);
      }, 340);

      const endTimer = window.setTimeout(() => {
        finishTransition(true);
      }, TRANSITION_MS + 16);

      transitionRef.current = {
        oldIdx: prevIdx,
        newIdx: nextIdx,
        anims,
        navTimer,
        endTimer,
        copyGhost: newCopyGhost,
      };

      resetAutoplay();
    },
    [
      ensureCopyGhost,
      finishTransition,
      resetAutoplay,
      setSlideActiveAttrs,
      showBeforeStill,
      stopClip,
      syncDashDom,
    ]
  );

  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  }, [go]);

  const requestStep = useCallback(
    (dir: 1 | -1) => {
      const now = performance.now();
      const target = curRef.current + dir;
      if (target < 0 || target >= SLIDES.length) {
        resetAutoplay();
        return;
      }

      const elapsed = now - lastStepAtRef.current;
      if (elapsed >= STEP_COOLDOWN_MS) {
        lastStepAtRef.current = now;
        queuedStepRef.current = null;
        if (queueTimerRef.current !== null) {
          window.clearTimeout(queueTimerRef.current);
          queueTimerRef.current = null;
        }
        goRef.current(target, dir);
      } else {
        queuedStepRef.current = { dir, at: now };
        if (queueTimerRef.current === null) {
          queueTimerRef.current = window.setTimeout(() => {
            queueTimerRef.current = null;
            const q = queuedStepRef.current;
            queuedStepRef.current = null;
            if (!q || overlayOpenRef.current) return;
            const fireNow = performance.now();
            if (fireNow - q.at < STEP_QUEUE_MAX_AGE_MS) {
              const nextTarget = curRef.current + q.dir;
              if (nextTarget >= 0 && nextTarget < SLIDES.length) {
                lastStepAtRef.current = fireNow;
                goRef.current(nextTarget, q.dir);
              }
            }
          }, STEP_COOLDOWN_MS - elapsed);
        }
        resetAutoplay();
      }
    },
    [resetAutoplay]
  );

  const bumpCartBadge = useCallback((isFirst: boolean) => {
    const badge = badgeRef.current;
    if (!badge || reducedMotionRef.current) return;
    badge.animate(
      [
        { transform: `scale(${isFirst ? 0 : 1})` },
        { transform: 'scale(1.35)', offset: 0.45 },
        { transform: 'scale(1)' },
      ],
      { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }
    );
  }, []);

  const squishCart = useCallback(() => {
    const cartEl = cartRef.current;
    if (!cartEl || reducedMotionRef.current) return;
    cartEl.animate(
      [
        { transform: 'scale(1, 1)', offset: 0 },
        { transform: 'scale(1.14, 0.84)', offset: 0.28 },
        { transform: 'scale(0.95, 1.08)', offset: 0.58 },
        { transform: 'scale(1.02, 0.98)', offset: 0.8 },
        { transform: 'scale(1, 1)', offset: 1 },
      ],
      { duration: 560, easing: 'ease-out' }
    );
  }, []);

  const addItemToCart = useCallback((itemId: string) => {
    setCartCounts((prev) => {
      const prevTotal = Object.values(prev).reduce((s, v) => s + v, 0);
      prevCartCountRef.current = prevTotal;
      return { ...prev, [itemId]: (prev[itemId] ?? 0) + 1 };
    });
  }, []);

  useEffect(() => {
    if (totalCartCount > 0 && totalCartCount !== prevCartCountRef.current) {
      const isFirst = prevCartCountRef.current === 0;
      prevCartCountRef.current = totalCartCount;
      bumpCartBadge(isFirst);
    }
  }, [totalCartCount, bumpCartBadge]);

  const handleShopNow = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, idx: number) => {
      e.preventDefault();
      resetAutoplay();
      const slide = SLIDES[idx];

      if (reducedMotionRef.current) {
        addItemToCart(slide.id);
        return;
      }

      const plateImg = plateRefs.current[idx];
      const cartEl = cartRef.current;
      if (!plateImg || !cartEl) {
        addItemToCart(slide.id);
        squishCart();
        return;
      }

      const rect = plateImg.getBoundingClientRect();
      const cartRect = cartEl.getBoundingClientRect();
      if (rect.width <= 0 || cartRect.height <= 0) {
        addItemToCart(slide.id);
        squishCart();
        return;
      }

      const k = rect.width / 2048;
      const canW = 224 * k;
      const canH = 564 * k;
      const sx = rect.left + (806 + 112) * k;
      const sy = rect.top + (134 + 282) * k;
      const ex = cartRect.left + cartRect.width / 2;
      const ey = cartRect.top + 0.55 * cartRect.height;
      const cx = sx + 0.8 * (ex - sx);
      const cy = Math.max(6, ey - 80);
      const endScale = (0.95 * cartRect.height) / canH;
      const tiltDir = ex >= sx ? 1 : -1;

      const fly = document.createElement('div');
      fly.className = 'fly';
      fly.style.width = `${canW}px`;
      fly.style.height = `${canH}px`;
      fly.style.backgroundImage = `url("${plateImg.currentSrc || slide.plateUrl}")`;
      fly.style.backgroundSize = `${rect.width}px auto`;
      fly.style.backgroundPosition = `${-806 * k}px ${-134 * k}px`;
      fly.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fly);

      let start = 0;
      const dur = 1000;

      const stepFly = (now: number) => {
        if (start === 0) start = now;
        const p = Math.min(1, (now - start) / dur);
        const t = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const mt = 1 - t;
        const x = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
        const y = mt * mt * sy + 2 * mt * t * cy + t * t * ey;
        const lift = p < 0.14 ? 1 + 0.06 * Math.sin((p / 0.14) * (Math.PI / 2)) : 1.06;
        const scale = lift * (1 + (endScale - 1) * Math.pow(t, 0.6));
        const rot = 14 * tiltDir * Math.sin(Math.PI * t);
        const opacity = p > 0.9 ? Math.max(0, (1 - p) / 0.1) : 1;

        fly.style.transform = `translate3d(${x - canW / 2}px, ${y - canH / 2}px, 0) rotate(${rot}deg) scale(${scale})`;
        fly.style.opacity = String(opacity);

        if (p < 1) {
          requestAnimationFrame(stepFly);
        } else {
          fly.remove();
          addItemToCart(slide.id);
          squishCart();
        }
      };

      requestAnimationFrame(stepFly);
    },
    [addItemToCart, resetAutoplay, squishCart]
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onMqChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
      if (ev.matches) {
        if (autoplayTimerRef.current !== null) {
          window.clearTimeout(autoplayTimerRef.current);
          autoplayTimerRef.current = null;
        }
        stopClip(curRef.current);
      } else {
        resetAutoplay();
      }
    };
    mq.addEventListener('change', onMqChange);

    for (let i = 0; i < SLIDES.length; i++) {
      setSlideActiveAttrs(i, i === 0);
    }

    fit();

    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        fit();
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    document.fonts?.ready.then(() => fit());

    let unmounted = false;
    const bootCacheAndClip = async () => {
      await tryGetDiskCachedVideoBlobUrl(SLIDES[0].videoUrl).catch(() => {});
      const firstPlate = plateRefs.current[0];
      if (firstPlate && typeof firstPlate.decode === 'function') {
        await firstPlate.decode().catch(() => {});
      }
      if (unmounted) return;
      fit();
      if (!reducedMotionRef.current && !document.hidden) {
        startClip(0);
        resetAutoplay();
      }
      warmAllAssetsInCache();
    };
    void bootCacheAndClip();

    const onVisibility = () => {
      const idx = curRef.current;
      const v = videoRefs.current[idx];
      if (document.hidden) {
        if (autoplayTimerRef.current !== null) {
          window.clearTimeout(autoplayTimerRef.current);
          autoplayTimerRef.current = null;
        }
        if (v && !v.paused && !clipEndedRef.current[idx]) {
          v.pause();
        }
      } else if (!reducedMotionRef.current) {
        if (v && clipActiveRef.current[idx] && !clipEndedRef.current[idx]) {
          v.play().catch(() => {});
        }
        resetAutoplay();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onWheel = (e: WheelEvent) => {
      if (overlayOpenRef.current) return;
      e.preventDefault();

      let raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) raw *= 40;
      else if (e.deltaMode === 2) raw *= window.innerHeight;

      const a = Math.abs(raw);
      if (a < 1) return;

      const dir: 1 | -1 = raw > 0 ? 1 : -1;
      const now = performance.now();
      const ws = wheelStateRef.current;
      const insideWindow = now - lastStepAtRef.current < STEP_COOLDOWN_MS;
      const gapThreshold = insideWindow ? 400 : 180;

      if (now - ws.lastAt > gapThreshold || (ws.lastDir !== 0 && dir !== ws.lastDir)) {
        ws.deltas = [];
        ws.armed = true;
      }

      const prev = ws.deltas.length ? ws.deltas[ws.deltas.length - 1] : 0;
      if (ws.deltas.length && a < prev * 0.97) {
        ws.armed = true;
      }

      const recent = ws.deltas.slice(-4);
      const avg = recent.length ? recent.reduce((s, v) => s + v, 0) / recent.length : 0;

      if (ws.armed && (ws.deltas.length === 0 || (a > avg * 1.35 + 2 && a > prev * 1.1))) {
        requestStep(dir);
        ws.armed = false;
      } else if (
        ws.deltas.length >= 2 &&
        a >= avg * 0.98 &&
        a >= 8 &&
        now - lastStepAtRef.current >= STEP_COOLDOWN_MS
      ) {
        requestStep(dir);
        ws.armed = false;
      }

      ws.deltas.push(a);
      if (ws.deltas.length > 8) ws.deltas.shift();
      ws.lastAt = now;
      ws.lastDir = dir;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (overlayOpenRef.current || e.touches.length === 0) return;
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (overlayOpenRef.current) return;
      e.preventDefault();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (overlayOpenRef.current || !touchStartRef.current || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
      const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
      touchStartRef.current = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 40) return;

      const dir: 1 | -1 =
        Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 1 : -1) : dx < 0 ? 1 : -1;
      requestStep(dir);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && overlayOpenRef.current) {
        setOverlay(null);
        return;
      }
      if (overlayOpenRef.current) return;

      const target = e.target as HTMLElement | null;
      const isInteractive =
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA');

      if (e.key === ' ' && isInteractive) return;

      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowRight' ||
        e.key === 'PageDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
        requestStep(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        requestStep(-1);
      }
    };

    const hero = heroRef.current;
    hero?.addEventListener('wheel', onWheel, { passive: false });
    hero?.addEventListener('touchstart', onTouchStart, { passive: true });
    hero?.addEventListener('touchmove', onTouchMove, { passive: false });
    hero?.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      unmounted = true;
      mq.removeEventListener('change', onMqChange);
      window.removeEventListener('resize', onResize);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      document.removeEventListener('visibilitychange', onVisibility);
      hero?.removeEventListener('wheel', onWheel);
      hero?.removeEventListener('touchstart', onTouchStart);
      hero?.removeEventListener('touchmove', onTouchMove);
      hero?.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      if (autoplayTimerRef.current !== null) window.clearTimeout(autoplayTimerRef.current);
      if (queueTimerRef.current !== null) window.clearTimeout(queueTimerRef.current);
      if (transitionRef.current) {
        window.clearTimeout(transitionRef.current.navTimer);
        window.clearTimeout(transitionRef.current.endTimer);
        for (const a of transitionRef.current.anims) a.cancel();
      }
    };
  }, [
    fit,
    requestStep,
    resetAutoplay,
    setSlideActiveAttrs,
    startClip,
    stopClip,
    warmAllAssetsInCache,
  ]);

  useEffect(() => {
    if (overlay !== null) {
      if (autoplayTimerRef.current !== null) {
        window.clearTimeout(autoplayTimerRef.current);
        autoplayTimerRef.current = null;
      }
    } else {
      resetAutoplay();
    }
  }, [overlay, resetAutoplay]);

  const currentSlide: SlideSpec = SLIDES[activeDash];
  const activeCategory =
    CAFE_CATEGORIES.find((c) => c.id === activeCategoryId) ?? CAFE_CATEGORIES[0];

  const cartItemsList = useMemo(
    () =>
      catalogItems
        .map((item) => ({ ...item, qty: cartCounts[item.id] ?? 0 }))
        .filter((item) => item.qty > 0),
    [catalogItems, cartCounts]
  );

  const cartSubtotal = useMemo(
    () => cartItemsList.reduce((sum, item) => sum + item.qty * item.priceToman, 0),
    [cartItemsList]
  );

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalogItems.slice(0, 6);
    return catalogItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
    );
  }, [catalogItems, searchQuery]);

  return (
    <>
      <main className="hero" ref={heroRef} aria-label="ویترین قهوه سرددم نوکتورن">
        {/* Slides */}
        {SLIDES.map((slide, idx) => {
          const HeadingTag = idx === 0 ? 'h1' : 'h2';
          return (
            <section
              key={slide.id}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              className={`slide${idx === 0 ? ' is-on' : ''}`}
              style={slideStyles[idx]}
              aria-roledescription="slide"
              aria-label={`اسلاید ${idx + 1} از ${SLIDES.length}: ${slide.name}`}
            >
              <div className="art">
                <div
                  className="mv"
                  ref={(el) => {
                    mvRefs.current[idx] = el;
                  }}
                >
                  <img
                    ref={(el) => {
                      plateRefs.current[idx] = el;
                    }}
                    className="plate"
                    src={slide.plateUrl}
                    alt={slide.alt}
                    decoding="async"
                    fetchPriority={idx === 0 ? 'high' : 'low'}
                  />
                  <img
                    className="mir l"
                    src={slide.plateUrl}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                  />
                  <img
                    className="mir r"
                    src={slide.plateUrl}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                  />
                  <div
                    className="vid"
                    ref={(el) => {
                      vidBoxRefs.current[idx] = el;
                    }}
                    style={vidStyles[idx]}
                    aria-hidden="true"
                  >
                    <img
                      ref={(el) => {
                        preImgRefs.current[idx] = el;
                      }}
                      className="pre"
                      src={slide.beforeUrl}
                      alt=""
                      decoding="async"
                    />
                    <video
                      ref={(el) => {
                        videoRefs.current[idx] = el;
                      }}
                      src={slide.videoUrl}
                      muted
                      playsInline
                      disablePictureInPicture
                      crossOrigin="anonymous"
                      preload={slide.preload}
                    />
                  </div>
                  <img
                    className="seam"
                    src={slide.plateUrl}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                  />
                </div>
              </div>

              <div
                className="copy"
                ref={(el) => {
                  copyRefs.current[idx] = el;
                }}
              >
                <div className="pill">{slide.pill}</div>
                <HeadingTag className="head">
                  <span>{slide.headLine1}</span>
                  <span>{slide.headLine2}</span>
                </HeadingTag>
                <p className="body">
                  <span>{slide.bodyLine1}</span> <span>{slide.bodyLine2}</span>
                </p>
                <div className="actions">
                  <a
                    href={`#shop-${slide.id}`}
                    className="btn fill"
                    onClick={(e) => handleShopNow(e, idx)}
                  >
                    سفارش سریع
                  </a>
                  <a
                    href={`#learn-${slide.id}`}
                    className="btn line"
                    onClick={(e) => {
                      e.preventDefault();
                      setOverlay('learn');
                    }}
                  >
                    جزئیات بیشتر
                  </a>
                </div>
              </div>
            </section>
          );
        })}

        {/* Fixed RTL Navigation with Cafe Categories */}
        <header className="nav">
          <a
            href="#home"
            className="logo"
            onClick={(e) => {
              e.preventDefault();
              setOverlay(null);
              go(0);
            }}
          >
            نوکتورن
          </a>

          <nav className="links" aria-label="دسته‌بندی منوی کافه">
            {CAFE_CATEGORIES.map((category) => (
              <a
                key={category.id}
                href={`#category-${category.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveCategoryId(category.id);
                  setOverlay('menu');
                }}
              >
                {category.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            className="search-btn"
            aria-label="جستجو در منو و نوشیدنی‌ها"
            onClick={() => {
              setSearchQuery('');
              setOverlay('search');
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle
                cx="10.5"
                cy="10.5"
                r="7"
                stroke="currentColor"
                strokeWidth="2.2"
              />
              <line
                x1="16"
                y1="16"
                x2="21.5"
                y2="21.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <a
            ref={cartRef}
            href="#cart"
            className="cart"
            aria-label={
              totalCartCount > 0 ? `سبد خرید، ${totalCartCount} محصول` : 'سبد خرید'
            }
            onClick={(e) => {
              e.preventDefault();
              setCheckoutDone(false);
              setOverlay('cart');
            }}
          >
            سبد خرید
            {totalCartCount > 0 && (
              <span ref={badgeRef} className="badge">
                {totalCartCount.toLocaleString('fa-IR')}
              </span>
            )}
          </a>
        </header>

        {/* Side Arrows */}
        <button
          id="prev"
          type="button"
          className="arrow"
          aria-label="اسلاید قبلی"
          onClick={() => go(curRef.current - 1, -1)}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polyline
              points="15 18 9 12 15 6"
              stroke="#0b0f18"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button
          id="next"
          type="button"
          className="arrow"
          aria-label="اسلاید بعدی"
          onClick={() => go(curRef.current + 1, 1)}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polyline
              points="9 18 15 12 9 6"
              stroke="#0b0f18"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {/* Slide Dashes */}
        <div id="dashes" role="tablist" aria-label="انتخاب طعم قهوه">
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              ref={(el) => {
                dashRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              className="dash"
              aria-label={slide.name}
              aria-selected={activeDash === idx}
              onClick={() => go(idx)}
            />
          ))}
        </div>
      </main>

      {/* Clean RTL Drawers */}
      {overlay !== null && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-end bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOverlay(null);
          }}
        >
          <div className="relative h-full w-full max-w-md overflow-y-auto bg-[#0b0e16] text-[#eef2f6] border-r border-white/10 p-7 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-white/10">
                <span
                  className="text-2xl text-white"
                  style={{ fontFamily: '"RokhFaNum", "Morabba", serif', fontWeight: 700 }}
                >
                  {overlay === 'cart' && 'سبد خرید شما'}
                  {overlay === 'search' && 'جستجو در منوی کافه'}
                  {overlay === 'learn' && `کُلد برو ${currentSlide.name}`}
                  {overlay === 'menu' && `منوی کافه · ${activeCategory.label}`}
                </span>
                <button
                  type="button"
                  onClick={() => setOverlay(null)}
                  aria-label="بستن پنجره"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/80 hover:text-white hover:border-white/35 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {overlay === 'menu' && (
                <div className="mt-5 space-y-5">
                  <div className="flex flex-wrap gap-1.5">
                    {CAFE_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategoryId(cat.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          cat.id === activeCategory.id
                            ? 'bg-[#cd9f6e] text-[#15100a]'
                            : 'bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <p className="text-xs leading-relaxed text-white/60">
                    {activeCategory.subtitle}
                  </p>

                  <div className="space-y-3">
                    {activeCategory.items.map((item) => {
                      const qty = cartCounts[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white">
                                  {item.name}
                                </span>
                                {item.tag && (
                                  <span className="text-[11px] text-[#cf9e61]">
                                    · {item.tag}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-white/60">
                                {item.description}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-[#d0a473] whitespace-nowrap">
                              {formatToman(item.priceToman)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            {typeof item.slideIdx === 'number' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const target = item.slideIdx!;
                                  setOverlay(null);
                                  go(target);
                                }}
                                className="inline-flex items-center gap-1 text-xs text-white/70 hover:text-[#cf9e61] transition-colors cursor-pointer"
                              >
                                <span>مشاهده در ویترین</span>
                                <ArrowLeft className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <span />
                            )}

                            <div className="flex items-center gap-2">
                              {qty > 0 && (
                                <>
                                  <button
                                    type="button"
                                    aria-label={`کم کردن ${item.name}`}
                                    onClick={() =>
                                      setCartCounts((prev) => ({
                                        ...prev,
                                        [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1),
                                      }))
                                    }
                                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white/40 cursor-pointer"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="w-5 text-center text-xs font-medium tabular-nums">
                                    {qty.toLocaleString('fa-IR')}
                                  </span>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => addItemToCart(item.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#cd9f6e] px-3 text-xs font-medium text-[#15100a] hover:brightness-110 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                                <span>افزودن</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {overlay === 'cart' && (
                <div className="mt-6 space-y-6">
                  {checkoutDone ? (
                    <div className="rounded-2xl border border-[#cf9e61]/30 bg-[#cf9e61]/10 p-6 text-center space-y-3">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#cf9e61] text-[#15100a]">
                        <Check className="h-5 w-5" />
                      </div>
                      <h3 className="text-lg font-bold text-white">سفارش شما ثبت شد</h3>
                      <p className="text-sm text-white/75 leading-relaxed">
                        سفارش کافه و قوطی‌های خنک نوکتورن با بسته‌بندی سرد آماده ارسال می‌شوند.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutDone(false);
                          setOverlay(null);
                        }}
                        className="mt-2 inline-flex h-10 items-center justify-center rounded-full bg-[#d0a473] px-6 text-sm font-medium text-[#15100a] cursor-pointer"
                      >
                        بازگشت به ویترین
                      </button>
                    </div>
                  ) : (
                    <>
                      {cartItemsList.length === 0 ? (
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6 text-center space-y-3">
                          <p className="text-sm text-white/70">سبد خرید شما هنوز خالی است.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategoryId(CAFE_CATEGORIES[0].id);
                              setOverlay('menu');
                            }}
                            className="inline-flex h-9 items-center justify-center rounded-full border border-[#cf9e61] px-5 text-xs font-medium text-[#cf9e61] hover:bg-[#cf9e61]/10 cursor-pointer"
                          >
                            مشاهده منوی کافه
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {cartItemsList.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-white truncate">
                                  {item.name}
                                </div>
                                <div className="text-xs text-white/55 mt-0.5 truncate">
                                  {formatToman(item.priceToman)}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`کم کردن ${item.name}`}
                                  onClick={() =>
                                    setCartCounts((prev) => ({
                                      ...prev,
                                      [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1),
                                    }))
                                  }
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white/40 cursor-pointer"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-6 text-center text-sm font-medium tabular-nums">
                                  {item.qty.toLocaleString('fa-IR')}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`افزودن ${item.name}`}
                                  onClick={() => addItemToCart(item.id)}
                                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#cd9f6e] text-[#15100a] hover:brightness-110 cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="border-t border-white/10 pt-4 space-y-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-white/65">
                            جمع کل ({totalCartCount.toLocaleString('fa-IR')} محصول)
                          </span>
                          <span className="text-base font-bold text-white tabular-nums">
                            {formatToman(cartSubtotal)}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={totalCartCount === 0}
                          onClick={() => {
                            setCartCounts({});
                            prevCartCountRef.current = 0;
                            setCheckoutDone(true);
                          }}
                          className="w-full h-11 rounded-full bg-[#d0a473] text-[#15100a] text-sm font-bold hover:brightness-105 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          {totalCartCount > 0 ? 'تکمیل سفارش' : 'ابتدا نوشیدنی انتخاب کنید'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {overlay === 'search' && (
                <div className="mt-6 space-y-5">
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجوی نام نوشیدنی، وانیل، کارامل، اسپرسو..."
                    className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#cf9e61] focus:outline-none"
                  />
                  <div className="space-y-3">
                    {filteredSearchItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof item.slideIdx === 'number') {
                              setOverlay(null);
                              go(item.slideIdx);
                            } else {
                              addItemToCart(item.id);
                              setOverlay('cart');
                            }
                          }}
                          className="text-right min-w-0 flex-1 cursor-pointer group"
                        >
                          <div className="text-sm font-bold text-white group-hover:text-[#cf9e61] transition-colors truncate">
                            {item.name}
                          </div>
                          <div className="text-xs text-white/55 mt-1 truncate">
                            {item.subtitle}
                          </div>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-medium text-[#d0a473]">
                            {formatToman(item.priceToman)}
                          </span>
                          <button
                            type="button"
                            aria-label={`افزودن ${item.name}`}
                            onClick={() => addItemToCart(item.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#cd9f6e] text-[#15100a] hover:brightness-110 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {filteredSearchItems.length === 0 && (
                      <p className="text-sm text-white/55">موردی مطابق جستجوی شما پیدا نشد.</p>
                    )}
                  </div>
                </div>
              )}

              {overlay === 'learn' && (
                <div className="mt-6 space-y-6">
                  <div>
                    <div className="text-xs font-medium text-[#cf9e61]">
                      {currentSlide.pill}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-white/80">
                      {currentSlide.story}
                    </p>
                  </div>

                  <div>
                    <div className="text-xs text-white/50 mb-1.5">نت‌های طعمی</div>
                    <p className="text-sm text-white/90">{currentSlide.notes.join(' · ')}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {currentSlide.details.map((d) => (
                      <div
                        key={d.label}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
                      >
                        <div className="text-xs text-white/50">{d.label}</div>
                        <div className="mt-1 text-sm font-medium text-white">{d.value}</div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      addItemToCart(currentSlide.id);
                      setOverlay('cart');
                    }}
                    className="w-full h-11 rounded-full bg-[#d0a473] text-[#15100a] text-sm font-bold hover:brightness-105 transition cursor-pointer"
                  >
                    افزودن {currentSlide.name} به سبد خرید — {formatToman(currentSlide.priceToman)}
                  </button>
                </div>
              )}
            </div>

            <div className="pt-6 text-xs text-white/40">
              کافه و برشته‌کاری نوکتورن · سری سرددم ۳۳۰ میلی‌لیتر
            </div>
          </div>
        </div>
      )}
    </>
  );
}
