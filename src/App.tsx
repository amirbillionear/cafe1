import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Minus, ArrowRight, Check } from 'lucide-react';
import { SLIDES, type SlideSpec } from './slides';

type OverlayKind = 'cart' | 'search' | 'learn' | 'story' | 'contact' | 'journal' | null;

// Switch physics constants (measured frame by frame from reference reel)
const K = 2302;
const P = 2.4;
const OLD_COPY = 1.13;
const A = 214;
const T0 = 0.533;
const TAU = 0.197;
const CAP = 900;
const IN_ART = 0.47;
const F0 = 0.18;
const F1 = 0.82;
const END = 1.7;
const V0 = 750;
const KS = 0.07;
const AUTOPLAY_MS = 4500;
const STEP_COOLDOWN_MS = 1100;
const STEP_QUEUE_MAX_AGE_MS = 1600;

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

interface SwitchState {
  oldIdx: number;
  newIdx: number;
  dir: 1 | -1;
  carry: number;
  startTime: number;
  rafId: number;
  navSwitched: boolean;
  lastSignedIx: number;
  oldArtGhosts: HTMLElement[];
  oldCopyGhosts: HTMLElement[];
  newArtGhosts: HTMLElement[];
  newCopyGhosts: HTMLElement[];
}

export default function App() {
  const heroRef = useRef<HTMLElement | null>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const artRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mvRefs = useRef<(HTMLDivElement | null)[]>([]);
  const plateRefs = useRef<(HTMLImageElement | null)[]>([]);
  const vidBoxRefs = useRef<(HTMLDivElement | null)[]>([]);
  const preImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cartRef = useRef<HTMLAnchorElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);

  const curRef = useRef(0);
  const uRef = useRef(1);
  const reducedMotionRef = useRef(false);
  const switchRef = useRef<SwitchState | null>(null);
  const autoplayTimerRef = useRef<number | null>(null);
  const warmStartedRef = useRef(false);
  const warmedRef = useRef<boolean[]>([false, false, false]);
  const clipActiveRef = useRef<boolean[]>([false, false, false]);
  const clipEndedRef = useRef<boolean[]>([false, false, false]);

  // Step input queue / wheel state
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
  const [searchQuery, setSearchQuery] = useState('');
  const [checkoutDone, setCheckoutDone] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  const overlayOpenRef = useRef(false);
  useEffect(() => {
    overlayOpenRef.current = overlay !== null;
  }, [overlay]);

  const totalCartCount = useMemo(
    () => Object.values(cartCounts).reduce((sum, n) => sum + n, 0),
    [cartCounts]
  );
  const prevCartCountRef = useRef(0);

  // Precomputed immutable CSS variable objects per slide so React never overwrites imperative styles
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
            '--img': `url("${s.plateUrl}")`,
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

  // Fit 1440x900 design frame to viewport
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

  const startClip = useCallback((idx: number) => {
    if (reducedMotionRef.current) return;
    const vidBox = vidBoxRefs.current[idx];
    const video = videoRefs.current[idx];
    if (!vidBox || !video) return;

    clipActiveRef.current[idx] = true;
    clipEndedRef.current[idx] = false;

    vidBox.classList.add('on');
    video.classList.remove('on');
    try {
      video.currentTime = 0;
    } catch {
      // ignore if metadata not loaded yet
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
        // Fallback safety in case rVFC didn't fire synchronously
        window.setTimeout(revealVideo, 48);
      }
      if (idx === 0 && !warmStartedRef.current) {
        warmStartedRef.current = true;
        void (async () => {
          for (const targetIdx of [1, 2]) {
            if (curRef.current === targetIdx || warmedRef.current[targetIdx]) continue;
            const v = videoRefs.current[targetIdx];
            if (!v) continue;
            warmedRef.current[targetIdx] = true;
            try {
              v.muted = true;
              v.playbackRate = 1;
              await v.play();
              await new Promise((r) => window.setTimeout(r, 120));
              if (curRef.current === targetIdx || clipActiveRef.current[targetIdx]) continue;
              v.pause();
              v.currentTime = 0;
            } catch {
              // ignore warm-up errors
            }
          }
        })();
      }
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
  }, []);

  const removeGhosts = useCallback((ghosts: HTMLElement[]) => {
    for (const g of ghosts) {
      g.remove();
    }
  }, []);

  const createPlateGhosts = useCallback((idx: number): HTMLElement[] => {
    const art = artRefs.current[idx];
    const plate = plateRefs.current[idx];
    const vidBox = vidBoxRefs.current[idx];
    const preImg = preImgRefs.current[idx];
    const video = videoRefs.current[idx];
    if (!art || !plate) return [];

    const slideSpec = SLIDES[idx];
    const isClipVisible = !!vidBox?.classList.contains('on');
    const isVideoVisible = !!(video && video.classList.contains('on') && video.readyState >= 2);

    let snapshotCanvas: HTMLCanvasElement | null = null;
    if (isClipVisible && isVideoVisible && video) {
      try {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 540;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, 960, 540);
          snapshotCanvas = c;
        }
      } catch {
        snapshotCanvas = null;
      }
    }

    const clones: HTMLElement[] = [];
    for (let i = 0; i < 3; i++) {
      const mvClone = document.createElement('div');
      mvClone.className = 'mv ghost';
      mvClone.style.opacity = '0.001';
      mvClone.setAttribute('aria-hidden', 'true');

      const img = document.createElement('img');
      img.className = 'plate';
      img.src = plate.currentSrc || slideSpec.plateUrl;
      img.alt = '';
      img.decoding = 'async';
      mvClone.appendChild(img);

      const mirL = document.createElement('i');
      mirL.className = 'mir l';
      mirL.setAttribute('aria-hidden', 'true');
      mvClone.appendChild(mirL);

      const mirR = document.createElement('i');
      mirR.className = 'mir r';
      mirR.setAttribute('aria-hidden', 'true');
      mvClone.appendChild(mirR);

      if (isClipVisible) {
        const vClone = document.createElement('div');
        vClone.className = 'vid on';
        vClone.style.setProperty('--vy', slideSpec.vy);
        vClone.style.setProperty('--vs', slideSpec.vs);

        if (snapshotCanvas) {
          if (i === 0) {
            vClone.appendChild(snapshotCanvas);
          } else {
            const c2 = document.createElement('canvas');
            c2.width = 960;
            c2.height = 540;
            const ctx2 = c2.getContext('2d');
            if (ctx2) ctx2.drawImage(snapshotCanvas, 0, 0);
            vClone.appendChild(c2);
          }
        } else if (preImg) {
          const pClone = document.createElement('img');
          pClone.className = 'pre';
          pClone.src = preImg.currentSrc || slideSpec.beforeUrl;
          pClone.alt = '';
          vClone.appendChild(pClone);
        }
        mvClone.appendChild(vClone);
      }

      const seam = document.createElement('i');
      seam.className = 'seam';
      seam.setAttribute('aria-hidden', 'true');
      mvClone.appendChild(seam);

      art.appendChild(mvClone);
      clones.push(mvClone);
    }

    return clones;
  }, []);

  const createCopyGhosts = useCallback((idx: number): HTMLElement[] => {
    const slide = slideRefs.current[idx];
    const copy = copyRefs.current[idx];
    if (!slide || !copy) return [];

    const clones: HTMLElement[] = [];
    for (let i = 0; i < 9; i++) {
      const clone = copy.cloneNode(true) as HTMLElement;
      clone.classList.add('ghost');
      clone.setAttribute('aria-hidden', 'true');
      (clone as HTMLElement & { inert: boolean }).inert = true;
      clone.style.opacity = '0.001';
      clone.querySelectorAll('[alt]').forEach((el) => el.setAttribute('alt', ''));
      clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
      slide.appendChild(clone);
      clones.push(clone);
    }
    return clones;
  }, []);

  const endSwitch = useCallback(
    (hideOld = true) => {
      const st = switchRef.current;
      if (!st) return;
      cancelAnimationFrame(st.rafId);

      const { oldIdx, newIdx } = st;
      removeGhosts(st.oldArtGhosts);
      removeGhosts(st.oldCopyGhosts);
      removeGhosts(st.newArtGhosts);
      removeGhosts(st.newCopyGhosts);

      for (const idx of [oldIdx, newIdx]) {
        const mv = mvRefs.current[idx];
        const copy = copyRefs.current[idx];
        if (mv) {
          mv.style.transform = '';
          mv.style.opacity = '';
        }
        if (copy) {
          copy.style.transform = '';
          copy.style.opacity = '';
        }
      }

      const oldSlide = slideRefs.current[oldIdx];
      const newSlide = slideRefs.current[newIdx];
      if (oldSlide) {
        oldSlide.classList.remove('is-on');
        oldSlide.style.opacity = '';
        oldSlide.style.zIndex = '';
        oldSlide.style.pointerEvents = '';
        if (hideOld) {
          oldSlide.style.visibility = 'hidden';
        }
      }
      if (newSlide) {
        newSlide.classList.add('is-on');
        newSlide.style.visibility = 'visible';
        newSlide.style.opacity = '';
        newSlide.style.zIndex = '';
        newSlide.style.pointerEvents = '';
      }

      stopClip(oldIdx);
      if (heroRef.current) {
        heroRef.current.style.setProperty('--navInk', SLIDES[newIdx].colors.navInk);
      }
      setActiveDash(newIdx);
      switchRef.current = null;
    },
    [removeGhosts, stopClip]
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
        if (switchRef.current) endSwitch(true);
        for (let i = 0; i < n; i++) {
          const s = slideRefs.current[i];
          if (!s) continue;
          if (i === nextIdx) {
            s.classList.add('is-on');
            s.style.visibility = 'visible';
            s.style.opacity = '1';
            s.style.zIndex = '2';
          } else {
            s.classList.remove('is-on');
            s.style.visibility = 'hidden';
            s.style.opacity = '0';
            s.style.zIndex = '1';
          }
          stopClip(i);
        }
        curRef.current = nextIdx;
        heroRef.current?.style.setProperty('--navInk', SLIDES[nextIdx].colors.navInk);
        setActiveDash(nextIdx);
        return;
      }

      let carry = 0;
      if (switchRef.current) {
        carry = switchRef.current.lastSignedIx;
        endSwitch(false);
      }

      // Hide every slide except the old and new ones
      for (let i = 0; i < n; i++) {
        const s = slideRefs.current[i];
        if (!s) continue;
        if (i !== prevIdx && i !== nextIdx) {
          s.classList.remove('is-on');
          s.style.visibility = 'hidden';
          s.style.opacity = '0';
          s.style.zIndex = '0';
          stopClip(i);
        }
      }

      curRef.current = nextIdx;

      const oldSlide = slideRefs.current[prevIdx];
      const newSlide = slideRefs.current[nextIdx];
      if (oldSlide) {
        oldSlide.classList.remove('is-on');
        oldSlide.style.visibility = 'visible';
        oldSlide.style.opacity = '1';
        oldSlide.style.zIndex = '1';
        oldSlide.style.pointerEvents = 'none';
      }
      if (newSlide) {
        newSlide.classList.add('is-on');
        newSlide.style.visibility = 'visible';
        newSlide.style.opacity = '0.001';
        newSlide.style.zIndex = '2';
        newSlide.style.pointerEvents = 'auto';
      }

      // Pre-create ghost copies at opacity 0.001 before anything moves
      const oldArtGhosts = createPlateGhosts(prevIdx);
      const oldCopyGhosts = createCopyGhosts(prevIdx);
      const newArtGhosts = createPlateGhosts(nextIdx);
      const newCopyGhosts = createCopyGhosts(nextIdx);

      // Start the incoming slide's entrance clip
      startClip(nextIdx);

      const st: SwitchState = {
        oldIdx: prevIdx,
        newIdx: nextIdx,
        dir,
        carry,
        startTime: performance.now(),
        rafId: 0,
        navSwitched: false,
        lastSignedIx: dir * CAP,
        oldArtGhosts,
        oldCopyGhosts,
        newArtGhosts,
        newCopyGhosts,
      };
      switchRef.current = st;

      const applyGroup = (
        main: HTMLElement | null,
        clones: HTMLElement[],
        centerDesignX: number,
        L: number,
        isPlate: boolean,
        u: number
      ) => {
        if (!main) return;
        const layers = [main, ...clones];
        const count = layers.length;
        if (L < 1.5) {
          const px = centerDesignX * u;
          const tr = `translate3d(${px}px, 0, 0)`;
          main.style.transform = tr;
          main.style.opacity = '1';
          for (const c of clones) {
            c.style.transform = tr;
            c.style.opacity = '0.001';
          }
          return;
        }
        const textW = isPlate ? 1 : 1 - 0.75 * Math.min(1, L / 20);
        for (let j = 0; j < count; j++) {
          const offset = (j / (count - 1) - 0.5) * L;
          const px = (centerDesignX + offset) * u;
          const el = layers[j];
          el.style.transform = `translate3d(${px}px, 0, 0)`;
          el.style.opacity = isPlate ? String(1 / (j + 1)) : String(textW);
        }
      };

      const tick = (now: number) => {
        if (switchRef.current !== st) return;
        const t = Math.max(0, (now - st.startTime) / 1000);
        const u = uRef.current;
        const f = smoothstep((t - F0) / (F1 - F0));

        if (newSlide) {
          newSlide.style.opacity = String(Math.max(f, 0.001));
        }

        if (!st.navSwitched && f >= 0.5) {
          st.navSwitched = true;
          heroRef.current?.style.setProperty('--navInk', SLIDES[nextIdx].colors.navInk);
          setActiveDash(nextIdx);
        }

        if (f < 1) {
          const base = dir * (-K * Math.pow(t, P));
          const oldArtX = base + carry * IN_ART;
          const oldCopyX = base * OLD_COPY + carry;
          const vel = K * P * Math.pow(t, P - 1);
          const lOldArt = Math.min(220, Math.max(0, vel - V0) * KS);
          const lOldCopy = Math.min(220, Math.max(0, vel * OLD_COPY - V0) * KS);

          applyGroup(mvRefs.current[prevIdx], st.oldArtGhosts, oldArtX, lOldArt, true, u);
          applyGroup(copyRefs.current[prevIdx], st.oldCopyGhosts, oldCopyX, lOldCopy, false, u);
        } else if (oldSlide && oldSlide.style.visibility !== 'hidden') {
          oldSlide.style.visibility = 'hidden';
        }

        const rawIx = A * Math.exp(-(t - T0) / TAU);
        const capped = rawIx >= CAP;
        const ix = Math.min(CAP, rawIx);
        const signedIx = dir * ix;
        st.lastSignedIx = signedIx;

        const inCopySpeed = capped ? 0 : ix / TAU;
        const inArtSpeed = IN_ART * inCopySpeed;
        const lNewCopy = Math.min(220, Math.max(0, inCopySpeed - V0) * KS);
        const lNewArt = Math.min(220, Math.max(0, inArtSpeed - V0) * KS);

        applyGroup(mvRefs.current[nextIdx], st.newArtGhosts, IN_ART * signedIx, lNewArt, true, u);
        applyGroup(copyRefs.current[nextIdx], st.newCopyGhosts, signedIx, lNewCopy, false, u);

        if (t >= END) {
          endSwitch(true);
          return;
        }

        st.rafId = requestAnimationFrame(tick);
      };

      st.rafId = requestAnimationFrame(tick);
      resetAutoplay();
    },
    [createCopyGhosts, createPlateGhosts, endSwitch, resetAutoplay, startClip, stopClip]
  );

  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  }, [go]);

  // One-at-a-time step queue for wheel, touch, and keys (no wrap)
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

  // Badge bump animation helper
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

  const addSlideToCart = useCallback(
    (slideId: string) => {
      setCartCounts((prev) => {
        const prevTotal = Object.values(prev).reduce((s, v) => s + v, 0);
        prevCartCountRef.current = prevTotal;
        return { ...prev, [slideId]: (prev[slideId] ?? 0) + 1 };
      });
    },
    []
  );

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
        addSlideToCart(slide.id);
        return;
      }

      const plateImg = plateRefs.current[idx];
      const cartEl = cartRef.current;
      if (!plateImg || !cartEl) {
        addSlideToCart(slide.id);
        squishCart();
        return;
      }

      const rect = plateImg.getBoundingClientRect();
      const cartRect = cartEl.getBoundingClientRect();
      if (rect.width <= 0 || cartRect.height <= 0) {
        addSlideToCart(slide.id);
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

      const fly = document.createElement('div');
      fly.className = 'fly';
      fly.style.width = `${canW}px`;
      fly.style.height = `${canH}px`;
      fly.style.backgroundImage = `url("${plateImg.currentSrc || slide.plateUrl}")`;
      fly.style.backgroundSize = `${rect.width}px auto`;
      fly.style.backgroundPosition = `${-806 * k}px ${-134 * k}px`;
      fly.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fly);

      const start = performance.now();
      const dur = 1050;

      const stepFly = (now: number) => {
        const p = Math.min(1, (now - start) / dur);
        const t = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const mt = 1 - t;
        const x = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
        const y = mt * mt * sy + 2 * mt * t * cy + t * t * ey;
        const lift = p < 0.14 ? 1 + 0.06 * Math.sin((p / 0.14) * (Math.PI / 2)) : 1.06;
        const scale = lift * (1 + (endScale - 1) * Math.pow(t, 0.6));
        const rot = 14 * Math.sin(Math.PI * t);
        const opacity = p > 0.9 ? Math.max(0, (1 - p) / 0.1) : 1;

        fly.style.transform = `translate3d(${x - canW / 2}px, ${y - canH / 2}px, 0) rotate(${rot}deg) scale(${scale})`;
        fly.style.opacity = String(opacity);

        if (p < 1) {
          requestAnimationFrame(stepFly);
        } else {
          fly.remove();
          addSlideToCart(slide.id);
          squishCart();
        }
      };

      requestAnimationFrame(stepFly);
    },
    [addSlideToCart, resetAutoplay, squishCart]
  );

  // Lifecycle: reduced motion, fit(), image decode -> clip 0, visibilitychange, wheel/touch/keys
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

    fit();
    window.addEventListener('resize', fit);
    document.fonts?.ready.then(() => fit());

    let unmounted = false;
    const decodePlates = async () => {
      await Promise.allSettled(
        plateRefs.current.map((img) => {
          if (!img) return Promise.resolve();
          if (typeof img.decode === 'function') {
            return img.decode().catch(() => {});
          }
          return Promise.resolve();
        })
      );
      if (unmounted) return;
      fit();
      if (!reducedMotionRef.current && !document.hidden) {
        startClip(0);
        resetAutoplay();
      }
    };
    void decodePlates();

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
      window.removeEventListener('resize', fit);
      document.removeEventListener('visibilitychange', onVisibility);
      hero?.removeEventListener('wheel', onWheel);
      hero?.removeEventListener('touchstart', onTouchStart);
      hero?.removeEventListener('touchmove', onTouchMove);
      hero?.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      if (autoplayTimerRef.current !== null) window.clearTimeout(autoplayTimerRef.current);
      if (queueTimerRef.current !== null) window.clearTimeout(queueTimerRef.current);
      if (switchRef.current) cancelAnimationFrame(switchRef.current.rafId);
    };
  }, [endSwitch, fit, requestStep, resetAutoplay, startClip, stopClip]);

  // Pause autoplay while drawer is open, resume when closed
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
  const cartSubtotal = useMemo(
    () =>
      SLIDES.reduce((sum, s) => sum + (cartCounts[s.id] ?? 0) * s.price, 0),
    [cartCounts]
  );

  const filteredSlides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SLIDES;
    return SLIDES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.pill.toLowerCase().includes(q) ||
        s.bodyLine1.toLowerCase().includes(q) ||
        s.notes.some((n) => n.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  return (
    <>
      <main className="hero" ref={heroRef} aria-label="Nocturne Cold Brew Showcase">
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
              aria-label={`${idx + 1} of ${SLIDES.length}: ${slide.name}`}
            >
              <div
                className="art"
                ref={(el) => {
                  artRefs.current[idx] = el;
                }}
              >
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
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                  />
                  <i className="mir l" aria-hidden="true" />
                  <i className="mir r" aria-hidden="true" />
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
                  <i className="seam" aria-hidden="true" />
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
                    Shop Now
                  </a>
                  <a
                    href={`#learn-${slide.id}`}
                    className="btn line"
                    onClick={(e) => {
                      e.preventDefault();
                      setOverlay('learn');
                    }}
                  >
                    Learn More
                  </a>
                </div>
              </div>
            </section>
          );
        })}

        {/* Fixed Navigation */}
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
            Nocturne
          </a>

          <nav className="links" aria-label="Primary">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                setOverlay(null);
                go(0);
              }}
            >
              Home
            </a>
            <a
              href="#shop"
              onClick={(e) => {
                e.preventDefault();
                setCheckoutDone(false);
                setOverlay('cart');
              }}
            >
              Shop
            </a>
            <a
              href="#our-story"
              onClick={(e) => {
                e.preventDefault();
                setOverlay('story');
              }}
            >
              Our Story
            </a>
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                setContactSent(false);
                setOverlay('contact');
              }}
            >
              Contact Us
            </a>
            <a
              href="#journal"
              onClick={(e) => {
                e.preventDefault();
                setOverlay('journal');
              }}
            >
              Journal
            </a>
          </nav>

          <button
            type="button"
            className="search-btn"
            aria-label="Search brews"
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
              totalCartCount > 0
                ? `Cart, ${totalCartCount} ${totalCartCount === 1 ? 'item' : 'items'}`
                : 'Cart'
            }
            onClick={(e) => {
              e.preventDefault();
              setCheckoutDone(false);
              setOverlay('cart');
            }}
          >
            Cart
            {totalCartCount > 0 && (
              <span ref={badgeRef} className="badge">
                {totalCartCount}
              </span>
            )}
          </a>
        </header>

        {/* Side Arrows */}
        <button
          id="prev"
          type="button"
          className="arrow"
          aria-label="Previous slide"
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
          aria-label="Next slide"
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
        <div id="dashes" role="tablist" aria-label="Choose a brew">
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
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

      {/* Clean, focused drawers / modals for secondary actions */}
      {overlay !== null && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-end bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOverlay(null);
          }}
        >
          <div className="relative h-full w-full max-w-md overflow-y-auto bg-[#0b0e16] text-[#eef2f6] border-l border-white/10 p-7 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-white/10">
                <span
                  className="text-xl tracking-tight text-white"
                  style={{ fontFamily: "'Newsreader', Georgia, serif", fontWeight: 600 }}
                >
                  {overlay === 'cart' && 'Your Cart'}
                  {overlay === 'search' && 'Find a Brew'}
                  {overlay === 'learn' && currentSlide.name}
                  {overlay === 'story' && 'Our Story'}
                  {overlay === 'contact' && 'Contact Nocturne'}
                  {overlay === 'journal' && 'Cold Extraction Journal'}
                </span>
                <button
                  type="button"
                  onClick={() => setOverlay(null)}
                  aria-label="Close panel"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/80 hover:text-white hover:border-white/35 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {overlay === 'cart' && (
                <div className="mt-6 space-y-6">
                  {checkoutDone ? (
                    <div className="rounded-2xl border border-[#cf9e61]/30 bg-[#cf9e61]/10 p-6 text-center space-y-3">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#cf9e61] text-[#15100a]">
                        <Check className="h-5 w-5" />
                      </div>
                      <h3 className="text-lg font-semibold text-white">Order Reserved</h3>
                      <p className="text-sm text-white/75 leading-relaxed">
                        Your chilled Nocturne cans are queued for cold-pack dispatch.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutDone(false);
                          setOverlay(null);
                        }}
                        className="mt-2 inline-flex h-10 items-center justify-center rounded-full bg-[#d0a473] px-6 text-sm font-medium text-[#15100a] cursor-pointer"
                      >
                        Back to Slider
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {SLIDES.map((s, idx) => {
                          const qty = cartCounts[s.id] ?? 0;
                          return (
                            <div
                              key={s.id}
                              className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOverlay(null);
                                  go(idx);
                                }}
                                className="text-left cursor-pointer group"
                              >
                                <div className="text-xs uppercase tracking-widest text-[#cf9e61]">
                                  {s.pill}
                                </div>
                                <div className="text-base font-semibold text-white group-hover:underline">
                                  {s.name}
                                </div>
                                <div className="text-xs text-white/60 tabular-nums">
                                  {s.packLabel} · ${s.price.toFixed(2)}
                                </div>
                              </button>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`Remove one ${s.name}`}
                                  disabled={qty === 0}
                                  onClick={() =>
                                    setCartCounts((prev) => ({
                                      ...prev,
                                      [s.id]: Math.max(0, (prev[s.id] ?? 0) - 1),
                                    }))
                                  }
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white/40 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-6 text-center text-sm font-medium tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Add one ${s.name}`}
                                  onClick={() => addSlideToCart(s.id)}
                                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#cd9f6e] text-[#15100a] hover:brightness-110 cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="border-t border-white/10 pt-4 space-y-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-white/65">Subtotal ({totalCartCount} cans)</span>
                          <span className="text-lg font-semibold text-white tabular-nums">
                            ${cartSubtotal.toFixed(2)}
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
                          className="w-full h-11 rounded-full bg-[#d0a473] text-[#15100a] text-sm font-semibold hover:brightness-105 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          {totalCartCount > 0 ? 'Reserve Cold Pack' : 'Add a can to continue'}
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
                    placeholder="Search vanilla, caramel, dark roast..."
                    className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#cf9e61] focus:outline-none"
                  />
                  <div className="space-y-3">
                    {filteredSlides.map((s) => {
                      const idx = SLIDES.findIndex((item) => item.id === s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setOverlay(null);
                            go(idx);
                          }}
                          className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left hover:border-[#cf9e61]/50 transition-colors cursor-pointer"
                        >
                          <div>
                            <div className="text-xs uppercase tracking-widest text-[#cf9e61]">
                              {s.pill}
                            </div>
                            <div className="text-base font-semibold text-white mt-0.5">
                              {s.name}
                            </div>
                            <div className="text-xs text-white/60 mt-1">
                              {s.notes.join(' · ')}
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 text-white/50 shrink-0" />
                        </button>
                      );
                    })}
                    {filteredSlides.length === 0 && (
                      <p className="text-sm text-white/55">No matching brews found.</p>
                    )}
                  </div>
                </div>
              )}

              {overlay === 'learn' && (
                <div className="mt-6 space-y-6">
                  <div>
                    <div className="text-xs uppercase tracking-widest text-[#cf9e61]">
                      {currentSlide.pill}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-white/80">
                      {currentSlide.story}
                    </p>
                  </div>

                  <div>
                    <div className="text-xs uppercase tracking-wider text-white/50 mb-2">
                      Tasting Notes
                    </div>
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
                      addSlideToCart(currentSlide.id);
                      setOverlay('cart');
                    }}
                    className="w-full h-11 rounded-full bg-[#d0a473] text-[#15100a] text-sm font-semibold hover:brightness-105 transition cursor-pointer"
                  >
                    Add {currentSlide.name} to Cart — ${currentSlide.price.toFixed(2)}
                  </button>
                </div>
              )}

              {overlay === 'story' && (
                <div className="mt-6 space-y-4 text-sm leading-relaxed text-white/80">
                  <p>
                    Nocturne began with one late-night obsession: cold brew coffee that keeps its
                    velvety chocolate depth without the harsh, sour bite of heat-extracted espresso.
                  </p>
                  <p>
                    Every batch is coarse-ground at dusk and steeped in 4°C mineral-balanced water
                    for eighteen hours, then double-filtered through fine linen and sealed under
                    nitrogen in tall 330ml cans.
                  </p>
                  <div className="pt-2 space-y-2 border-t border-white/10 text-xs text-white/60">
                    <div>Roastery · Portland &amp; Copenhagen</div>
                    <div>Extraction · 18–20 Hour Cold Steep</div>
                  </div>
                </div>
              )}

              {overlay === 'journal' && (
                <div className="mt-6 space-y-4">
                  {[
                    {
                      date: 'Issue 04 · Extraction',
                      title: 'Why 4°C changes cacao clarity in washed Colombian lots',
                      excerpt:
                        'Lower thermal energy slows bitter chlorogenic extraction while preserving caramelized sugars.',
                    },
                    {
                      date: 'Issue 03 · Texture',
                      title: 'Marbling sweet cream through high-density cold concentrate',
                      excerpt:
                        'How Madagascar vanilla bean infusion suspends cleanly over clear ice without separating.',
                    },
                    {
                      date: 'Issue 02 · Late Hours',
                      title: 'Salted caramelization and dark roast balance',
                      excerpt:
                        'Pairing burnt cane amber with smoky Sidamo beans for a mellow midnight pour.',
                    },
                  ].map((entry) => (
                    <article
                      key={entry.title}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-1.5"
                    >
                      <div className="text-xs text-[#cf9e61]">{entry.date}</div>
                      <h3 className="text-sm font-semibold text-white">{entry.title}</h3>
                      <p className="text-xs leading-relaxed text-white/65">{entry.excerpt}</p>
                    </article>
                  ))}
                </div>
              )}

              {overlay === 'contact' && (
                <div className="mt-6 space-y-5">
                  {contactSent ? (
                    <div className="rounded-xl border border-[#cf9e61]/30 bg-[#cf9e61]/10 p-5 text-sm text-white/85">
                      Message received. Our roastery desk responds within one business day.
                    </div>
                  ) : (
                    <form
                      className="space-y-4"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setContactSent(true);
                      }}
                    >
                      <div>
                        <label className="block text-xs text-white/60 mb-1.5">Email</label>
                        <input
                          type="email"
                          required
                          placeholder="you@studio.com"
                          className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#cf9e61] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-white/60 mb-1.5">Note</label>
                        <textarea
                          required
                          rows={3}
                          placeholder="Stockist inquiry, tasting boxes, or late-night feedback..."
                          className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#cf9e61] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full h-11 rounded-full bg-[#d0a473] text-[#15100a] text-sm font-semibold hover:brightness-105 transition cursor-pointer"
                      >
                        Send Message
                      </button>
                    </form>
                  )}
                  <div className="pt-3 border-t border-white/10 text-xs text-white/55">
                    Wholesale &amp; Press · hello@nocturnebrew.example
                  </div>
                </div>
              )}
            </div>

            <div className="pt-6 text-xs text-white/40">
              Nocturne Cold Brew · 330ml Tall Cans
            </div>
          </div>
        </div>
      )}
    </>
  );
}
