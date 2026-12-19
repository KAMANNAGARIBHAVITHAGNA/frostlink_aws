'use client';

import { useEffect, useRef, useState } from 'react';

interface SweaterItem {
  id: number;
  col: number;
  row: number;
  kind: string;
  labelKind: string;
  category: string;
  description: string;
}

const COLORS = [
  { name: 'Frost Blue', hex: '#A9C4D4', row: 0 },
  { name: 'Charcoal', hex: '#4B4F54', row: 1 },
  { name: 'Sage', hex: '#9FB09E', row: 2 },
  { name: 'Oatmeal', hex: '#DDD1BE', row: 3 },
] as const;

const ITEMS: SweaterItem[] = [
  {
    id: 0,
    col: 0,
    row: 0,
    kind: 'Wool Relief Blanket',
    labelKind: 'BLANKET',
    category: 'Winter Relief · Folded Blanket',
    description:
      'Thick, washable wool-blend blanket bundled for fast shelter intake and reliable overnight warmth.',
  },
  {
    id: 1,
    col: 1,
    row: 1,
    kind: 'Insulated Puffer Jacket',
    labelKind: 'JACKET',
    category: 'Winter Relief · Outerwear',
    description:
      'Wind-resistant padded winter jacket with a high collar and warm lining for freezing evenings.',
  },
  {
    id: 2,
    col: 2,
    row: 2,
    kind: 'Ribbed Knit Sweater',
    labelKind: 'SWEATER',
    category: 'Winter Relief · Knitwear',
    description:
      'Full-needle ribbed knit sweater offering soft, breathable layering warmth under coats or indoors.',
  },
  {
    id: 3,
    col: 3,
    row: 3,
    kind: 'Thermal Beanie & Scarf Kit',
    labelKind: 'THERMAL KIT',
    category: 'Winter Relief · Cold-Weather Kit',
    description:
      'Matched knit beanie and wrap scarf packed together to protect head and neck during outdoor outreach.',
  },
  {
    id: 4,
    col: 4,
    row: 1,
    kind: 'Wool Socks Bundle',
    labelKind: 'SOCKS',
    category: 'Winter Relief · Essentials',
    description:
      'Heavy-gauge thermal wool socks chosen for moisture control, cushioned soles and lasting warmth.',
  },
  {
    id: 5,
    col: 0,
    row: 2,
    kind: 'Fleece Shelter Blanket',
    labelKind: 'BLANKET',
    category: 'Winter Relief · Shelter Bundle',
    description:
      'Soft, quick-drying folded shelter blanket kept clean and ready for emergency night pickups.',
  },
];

// Ring geometry constants matching specification
const CX = 718;
const CY = 418;
const R = 411;
const DROP = 110;
const S0 = 0.97;
const TILT = 9;
const N = 6;
const STEP = (2 * Math.PI) / N;
const OMEGA = STEP / 4.2;

function spritePos(col: number, row: number) {
  return `${col * 25}% ${row * 33.333}%`;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function SweaterRingShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const artRefs = useRef<Array<HTMLDivElement | null>>([]);
  const art2Refs = useRef<Array<HTMLDivElement | null>>([]);
  const bagBtnRef = useRef<HTMLButtonElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [rows, setRows] = useState<number[]>(() => ITEMS.map((i) => i.row));
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [bagCount, setBagCount] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activeDot, setActiveDot] = useState(0);
  const [displayNum, setDisplayNum] = useState('01');
  const [rollingOut, setRollingOut] = useState(false);

  // Animation state kept in refs for 60fps requestAnimationFrame loop
  const stateRef = useRef({
    base: 0,
    fling: 0,
    autoWeight: 1,
    dragging: false,
    moved: false,
    startX: 0,
    lastX: 0,
    velocity: 0,
    detailTarget: 0,
    detailBlend: 0,
    openIdx: null as number | null,
    openRingX: CX,
    isPhone: false,
    bounceIdx: null as number | null,
    bounceStart: 0,
    reducedMotion: false,
  });

  // Sync React openIdx -> ref
  useEffect(() => {
    stateRef.current.openIdx = openIdx;
    stateRef.current.detailTarget = openIdx !== null ? 1 : 0;
  }, [openIdx]);

  // Roll index number transition
  const targetIdx = openIdx !== null ? openIdx : hoverIdx !== null ? hoverIdx : 0;
  const targetNumStr = String(targetIdx + 1).padStart(2, '0');
  const targetLabelKind = openIdx !== null ? ITEMS[openIdx].labelKind : hoverIdx !== null ? ITEMS[hoverIdx].labelKind : 'RELIEF';

  useEffect(() => {
    if (targetNumStr === displayNum) return;
    if (stateRef.current.reducedMotion) {
      setDisplayNum(targetNumStr);
      return;
    }
    setRollingOut(true);
    const t = window.setTimeout(() => {
      setDisplayNum(targetNumStr);
      setRollingOut(false);
    }, 280);
    return () => window.clearTimeout(t);
  }, [targetNumStr, displayNum]);

  // Escape key closes product view
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openIdx !== null) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Core 60fps ring animation loop
  useEffect(() => {
    const st = stateRef.current;
    st.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const updatePhone = () => {
      st.isPhone = window.innerWidth <= 820 && window.innerHeight > 520;
    };
    updatePhone();
    window.addEventListener('resize', updatePhone);

    let lastTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Update detail blend (560ms ease-in-out cubic)
      const stepDur = st.reducedMotion ? 0.001 : 0.56;
      if (st.detailBlend !== st.detailTarget) {
        const dir = st.detailTarget > st.detailBlend ? 1 : -1;
        st.detailBlend = clamp(st.detailBlend + (dir * dt) / stepDur, 0, 1);
      }
      const d = easeInOutCubic(st.detailBlend);

      // Rotate ring when not dragging and not in detail view
      if (!st.dragging && st.openIdx === null && !document.hidden) {
        if (Math.abs(st.fling) > 0.0005) {
          st.base += st.fling;
          st.fling *= Math.pow(0.92, dt * 60);
        } else {
          st.fling = 0;
        }
        st.autoWeight = Math.min(1, st.autoWeight + dt * 0.8);
        if (!st.reducedMotion) {
          st.base += OMEGA * dt * st.autoWeight;
        }
      }

      // Target coordinates for detail product view
      const targetX = st.isPhone ? 716 : 470;
      const targetY = st.isPhone ? 300 : 425;
      const targetScale = st.isPhone ? 0.86 : 1.12;

      const stageWidth = stageRef.current?.clientWidth || 1440;
      const u = stageWidth / 1440;

      // Position each sweater on the ring
      let frontIdx = 0;
      let maxCos = -2;

      for (let i = 0; i < N; i++) {
        const theta = st.base + i * STEP;
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const k = (1 + c) / 2;

        if (c > maxCos) {
          maxCos = c;
          frontIdx = i;
        }

        const rx = CX + R * s;
        const ry = CY + (1 - k) * DROP;
        const rs = S0 * (0.72 + 0.28 * k);
        const rRot = TILT * s;
        let z = Math.round(k * 100) + 1;

        let x = rx;
        let y = ry;
        let scale = rs;
        let rot = rRot;
        let opacity = 1;

        if (d > 0 && st.openIdx !== null) {
          if (i === st.openIdx) {
            x = rx + (targetX - rx) * d;
            y = ry + (targetY - ry) * d;
            scale = rs + (targetScale - rs) * d;
            rot = rRot * (1 - d);
            z = 300;
          } else {
            const away = rx < st.openRingX ? -1 : 1;
            x = rx + away * 240 * d;
            scale = rs * (1 - 0.45 * d);
            opacity = Math.max(0, 1 - 1.4 * d);
          }
        }

        // Swatch scale bounce
        if (st.bounceIdx === i) {
          const bt = (now - st.bounceStart) / 420;
          if (bt >= 1) {
            st.bounceIdx = null;
          } else {
            scale *= 1 + 0.035 * Math.sin(Math.PI * bt);
          }
        }

        const el = itemRefs.current[i];
        if (el) {
          el.style.transform = `translate(${x * u}px, ${y * u}px) scale(${scale}) rotate(${rot}deg)`;
          el.style.zIndex = String(z);
          el.style.opacity = String(opacity);
          el.style.pointerEvents = d > 0.2 && i !== st.openIdx ? 'none' : 'auto';
        }
      }

      // Shadow settles under the opened sweater
      if (shadowRef.current) {
        const sx = (targetX - CX) * 0.82 * d * u;
        const sy = ((targetY - CY) * d + (st.isPhone ? -60 * d : 0)) * u;
        const scx = 1 - 0.45 * d;
        shadowRef.current.style.transform = `translate(${sx}px, ${sy}px) scaleX(${scx})`;
      }

      // Fade pagination dots during product view
      dotsRef.current.forEach((dot) => {
        if (dot) dot.style.opacity = String(Math.max(0, 1 - d));
      });

      setActiveDot((prev) => {
        const next = frontIdx % 5;
        return prev === next ? prev : next;
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePhone);
    };
  }, []);

  // Drag & fling pointer handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || openIdx !== null) return;
    const st = stateRef.current;
    st.dragging = true;
    st.moved = false;
    st.startX = e.clientX;
    st.lastX = e.clientX;
    st.velocity = 0;
    st.fling = 0;
    st.autoWeight = 0;
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = stateRef.current;
      if (!st.dragging) return;
      const stageWidth = stageRef.current?.clientWidth || 1440;
      const pxPerDesign = stageWidth / 1440;
      const dxDesign = (e.clientX - st.lastX) / pxPerDesign;
      st.lastX = e.clientX;

      if (!st.moved && Math.abs(e.clientX - st.startX) / pxPerDesign > 6) {
        st.moved = true;
        setIsDragging(true);
      }
      const dTheta = dxDesign / R;
      st.base += dTheta;
      st.velocity = 0.6 * st.velocity + 0.4 * dTheta;
    };

    const onUp = () => {
      const st = stateRef.current;
      if (!st.dragging) return;
      st.dragging = false;
      setIsDragging(false);
      if (st.moved) {
        st.fling = clamp(st.velocity, -0.12, 0.12);
        st.autoWeight = 0;
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handleOpen = (idx: number) => {
    const st = stateRef.current;
    if (st.moved) {
      st.moved = false;
      return;
    }
    const theta = st.base + idx * STEP;
    st.openRingX = CX + R * Math.sin(theta);
    setOpenIdx(idx);
    window.setTimeout(() => closeBtnRef.current?.focus(), 260);
  };

  const handleClose = () => {
    const prev = openIdx;
    setOpenIdx(null);
    if (prev !== null) {
      window.setTimeout(() => itemRefs.current[prev]?.focus(), 100);
    }
  };

  const handleSwatch = (newRow: number) => {
    if (openIdx === null) return;
    const item = ITEMS[openIdx];
    if (rows[openIdx] === newRow) return;

    const art = artRefs.current[openIdx];
    const art2 = art2Refs.current[openIdx];
    const pos = spritePos(item.col, newRow);

    if (stateRef.current.reducedMotion || !art || !art2) {
      setRows((prev) => prev.map((r, i) => (i === openIdx ? newRow : r)));
      return;
    }

    art2.style.transition = 'none';
    art2.style.backgroundPosition = pos;
    art2.style.opacity = '0';
    void art2.offsetWidth;
    art2.style.transition = 'opacity 0.35s ease';
    art2.style.opacity = '1';

    window.setTimeout(() => {
      art.style.backgroundPosition = pos;
      art2.style.transition = 'none';
      art2.style.opacity = '0';
      setRows((prev) => prev.map((r, i) => (i === openIdx ? newRow : r)));
      stateRef.current.bounceIdx = openIdx;
      stateRef.current.bounceStart = performance.now();
    }, 360);
  };

  const handleAddToBag = () => {
    if (openIdx === null) return;
    const item = ITEMS[openIdx];
    const itemEl = itemRefs.current[openIdx];
    const bagEl = bagBtnRef.current;

    const finalizeBag = () => {
      setBagCount((c) => c + 1);
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 1800);

      if (bagEl && !stateRef.current.reducedMotion) {
        bagEl.animate(
          [
            { transform: 'scale(1) rotate(0deg)' },
            { transform: 'scale(1.28) rotate(-8deg)', offset: 0.32 },
            { transform: 'scale(0.94) rotate(4deg)', offset: 0.68 },
            { transform: 'scale(1) rotate(0deg)' },
          ],
          { duration: 520, easing: 'ease-out' },
        );
      }
      if (badgeRef.current && !stateRef.current.reducedMotion) {
        badgeRef.current.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }],
          { duration: 420, delay: 60, easing: 'cubic-bezier(.34,1.56,.64,1)' },
        );
      }
    };

    if (stateRef.current.reducedMotion || !itemEl || !bagEl) {
      finalizeBag();
      return;
    }

    const r1 = itemEl.getBoundingClientRect();
    const r2 = bagEl.getBoundingClientRect();
    const startX = r1.left;
    const startY = r1.top;
    const endX = r2.left + r2.width / 2 - r1.width / 2;
    const endY = r2.top + r2.height / 2 - r1.height / 2;
    const ctrlX = startX + 0.62 * (endX - startX);
    const ctrlY = Math.max(0, Math.min(startY, endY) - 0.12 * r1.height);
    const minScale = Math.max(0.04, (r2.width * 0.9) / r1.width);

    const flyer = document.createElement('div');
    flyer.style.cssText = `
      position:fixed;left:${startX}px;top:${startY}px;width:${r1.width}px;height:${r1.height}px;
      pointer-events:none;z-index:1000;transform-origin:center center;
      background-image:url("/frostlink-relief-sheet.webp");
      background-size:500% 400%;background-repeat:no-repeat;
      background-position:${spritePos(item.col, rows[openIdx])};
      filter:url(#frostlink-clean) drop-shadow(0 10px 14px rgba(90,70,60,.18));
    `;
    document.body.appendChild(flyer);

    const keyframes: Keyframe[] = [];
    const steps = 25;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const x = omt * omt * startX + 2 * omt * t * ctrlX + t * t * endX - startX;
      const y = omt * omt * startY + 2 * omt * t * ctrlY + t * t * endY - startY;
      const sc =
        t < 0.12
          ? 1 + 0.06 * Math.sin((t / 0.12) * Math.PI * 0.5)
          : 1.06 + (minScale - 1.06) * Math.pow((t - 0.12) / 0.88, 0.55);
      const rot = -14 * Math.sin(Math.PI * t);
      const opacity = t > 0.9 ? 1 - 0.6 * ((t - 0.9) / 0.1) : 1;
      keyframes.push({
        transform: `translate(${x}px, ${y}px) scale(${sc}) rotate(${rot}deg)`,
        opacity,
      });
    }

    const anim = flyer.animate(keyframes, {
      duration: 950,
      easing: 'cubic-bezier(.45,0,.25,1)',
    });
    anim.onfinish = () => {
      flyer.remove();
      finalizeBag();
    };
  };

  const activeItem = openIdx !== null ? ITEMS[openIdx] : null;
  const activeColor = activeItem ? COLORS[rows[openIdx!]] : COLORS[0];
  const isDetail = openIdx !== null;

  return (
    <section
      ref={sectionRef}
      id="sweater-collection"
      className="frost-sweater-section relative h-screen max-h-[960px] min-h-[680px] w-full overflow-hidden border-b border-[#C9D6C3] bg-[#F9F2E9] text-[#2F4534] select-none"
      style={
        {
          '--sheet': 'url("/frostlink-relief-sheet.webp")',
          '--n': 'calc(100vw / 1440)',
          '--u': 'min(100vw / 1440, min(100vh, 960px) / 900)',
        } as React.CSSProperties
      }
      aria-label="FrostLink Winter Relief Collection"
    >
      {/* Hidden SVG alpha cleanup filter */}
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="frostlink-clean" colorInterpolationFilters="sRGB">
            <feComponentTransfer>
              <feFuncA type="linear" slope="1.1" intercept="-0.1" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      {/* Top edge chrome */}
      <div
        className="pointer-events-none absolute z-20 font-bold tracking-[-0.035em] text-[#2F4534]"
        style={{
          left: 'calc(46 * var(--n))',
          top: 'calc(30 * var(--n))',
          fontSize: 'max(20px, calc(28 * var(--n)))',
          lineHeight: 1,
        }}
      >
        FROSTLINK
      </div>

      <div
        className="pointer-events-none absolute left-1/2 z-20 hidden -translate-x-1/2 text-center font-medium tracking-[0.32em] text-[#2F4534] uppercase whitespace-nowrap sm:block"
        style={{
          top: 'calc(37 * var(--n))',
          fontSize: 'max(9px, calc(10.5 * var(--n)))',
          lineHeight: 1.62,
          paddingLeft: '0.32em',
        }}
      >
        <div>WARMTH FOR EVERYDAY</div>
        <div>WINTER COLLECTION</div>
      </div>

      {/* Top-right bag button */}
      <div
        className="absolute z-30 flex items-center"
        style={{ right: 'calc(39 * var(--n))', top: 'calc(30 * var(--n))', gap: 'calc(16 * var(--n))' }}
      >
        <span
          className="hidden font-medium tracking-[0.32em] text-[#2F4534] uppercase md:inline"
          style={{ fontSize: 'max(9px, calc(9.5 * var(--n)))' }}
        >
          ESSENTIALS
        </span>
        <button
          ref={bagBtnRef}
          type="button"
          aria-label={`FrostLink bag, ${bagCount} item${bagCount === 1 ? '' : 's'}`}
          className="relative flex items-center justify-center rounded-full border border-[#C9D6C3] bg-[#F9F2E9] text-[#2F4534] transition-colors hover:border-[#2F4534]"
          style={{
            width: 'max(32px, calc(35 * var(--n)))',
            height: 'max(32px, calc(35 * var(--n)))',
          }}
        >
          <svg
            viewBox="0 0 16 16"
            className="h-[42%] w-[42%]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path d="M3.5 5.5h9l-.7 8h-7.6z" />
            <path d="M5.8 5.5V4.4a2.2 2.2 0 0 1 4.4 0v1.1" />
          </svg>
          {bagCount > 0 && (
            <span
              ref={badgeRef}
              className="absolute -top-1.5 -right-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#2F4534] px-1 text-[9.5px] font-semibold text-[#F9F2E9] tabular-nums"
            >
              {bagCount}
            </span>
          )}
        </button>
      </div>

      {/* Side editorial labels */}
      <div
        className="pointer-events-none absolute z-10 hidden font-medium tracking-[0.32em] text-[#2F4534] uppercase sm:block"
        style={{
          left: 'calc(46 * var(--n))',
          top: 'calc(124 * var(--n))',
          fontSize: 'max(9px, calc(10.5 * var(--n)))',
          lineHeight: 1.62,
        }}
      >
        BLANKETS, COATS &amp; KITS
      </div>
      <div
        className="pointer-events-none absolute z-10 hidden text-right font-medium tracking-[0.32em] text-[#2F4534] uppercase sm:block"
        style={{
          right: 'calc(38 * var(--n))',
          top: 'calc(124 * var(--n))',
          fontSize: 'max(9px, calc(10.5 * var(--n)))',
          lineHeight: 1.62,
        }}
      >
        <div>CLEAN &amp; SORTED</div>
        <div>SHELTER ESSENTIALS</div>
      </div>

      {/* Vertical far-left label */}
      <div
        className="pointer-events-none absolute z-10 hidden -rotate-90 items-center justify-center font-medium tracking-[0.32em] text-[#2F4534] uppercase whitespace-nowrap md:flex"
        style={{
          left: 'calc(26 * var(--n))',
          top: '50%',
          width: 0,
          fontSize: 'max(8px, calc(9 * var(--n)))',
        }}
      >
        EVERYDAY WARMTH FOR COLDER DAYS
      </div>

      {/* Centered 1440 x 900 scaled stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${
          isDetail ? 'cursor-default' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          width: 'calc(1440 * var(--u))',
          height: 'calc(900 * var(--u))',
          touchAction: 'pan-y',
        }}
      >
        {/* Ghost word "WARM" */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 text-center font-bold tracking-[-0.02em] text-[#E4ECE0]"
          style={{
            top: 'calc(109 * var(--u))',
            fontSize: 'calc(295 * var(--u))',
            lineHeight: 1,
          }}
        >
          WARM
        </div>

        {/* Soft radial floor shadow */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full"
          style={{
            left: 'calc(370 * var(--u))',
            top: 'calc(690 * var(--u))',
            width: 'calc(700 * var(--u))',
            height: 'calc(48 * var(--u))',
            background:
              'radial-gradient(ellipse at center, rgba(60,90,62,.16) 0%, rgba(60,90,62,.07) 55%, transparent 100%)',
            filter: 'blur(calc(3 * var(--u)))',
          }}
        />

        {/* Pagination dots */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 items-center"
          style={{ top: 'calc(752 * var(--u))', gap: 'calc(21 * var(--u))' }}
        >
          {[0, 1, 2, 3, 4].map((dotIdx) => (
            <span
              key={dotIdx}
              ref={(el) => {
                dotsRef.current[dotIdx] = el;
              }}
              className="rounded-full transition-colors duration-500"
              style={{
                width: 'max(6px, calc(9 * var(--u)))',
                height: 'max(6px, calc(9 * var(--u)))',
                backgroundColor: activeDot === dotIdx ? '#2F4534' : '#BCCBB5',
              }}
            />
          ))}
        </div>

        {/* 6 Rotating Sweater Elements */}
        {ITEMS.map((item, i) => {
          const colorName = COLORS[rows[i]].name;
          return (
            <div
              key={item.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              role="button"
              tabIndex={0}
              aria-label={`${colorName} ${item.kind}`}
              onClick={() => handleOpen(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpen(i);
                }
              }}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="absolute top-0 left-0 cursor-pointer outline-none"
              style={{
                width: 'calc(510 * var(--u))',
                height: 'calc(510 * var(--u))',
                marginLeft: 'calc(-255 * var(--u))',
                marginTop: 'calc(-255 * var(--u))',
                transformOrigin: 'center center',
              }}
            >
              <div
                ref={(el) => {
                  artRefs.current[i] = el;
                }}
                className="absolute inset-0"
                style={{
                  backgroundImage: 'var(--sheet)',
                  backgroundSize: '500% 400%',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: spritePos(item.col, rows[i]),
                  filter: 'url(#frostlink-clean)',
                }}
              />
              <div
                ref={(el) => {
                  art2Refs.current[i] = el;
                }}
                className="pointer-events-none absolute inset-0 opacity-0"
                style={{
                  backgroundImage: 'var(--sheet)',
                  backgroundSize: '500% 400%',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: spritePos(item.col, rows[i]),
                  filter: 'url(#frostlink-clean)',
                }}
              />
            </div>
          );
        })}

        {/* Close button in product view */}
        <button
          ref={closeBtnRef}
          type="button"
          aria-label="Close FrostLink product view"
          onClick={handleClose}
          className="absolute z-[310] flex items-center justify-center rounded-full border border-[#C9D6C3] bg-[#F9F2E9]/85 text-[#2F4534] transition-all hover:border-[#2F4534]"
          style={{
            left: 'calc((470 + 205 * 1.12) * var(--u))',
            top: 'calc((425 - 200 * 1.12) * var(--u))',
            width: 'max(34px, calc(44 * var(--u)))',
            height: 'max(34px, calc(44 * var(--u)))',
            transform: isDetail ? 'translate(-50%, -50%) scale(1)' : 'translate(-50%, -50%) scale(0.6)',
            opacity: isDetail ? 1 : 0,
            pointerEvents: isDetail ? 'auto' : 'none',
            transitionDelay: isDetail ? '0.25s' : '0s',
            transitionDuration: '0.4s',
          }}
        >
          <svg
            viewBox="0 0 12 12"
            className="h-[36%] w-[36%]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" />
          </svg>
        </button>

        {/* Product Detail Panel (Desktop right side) */}
        <div
          className={`absolute z-[280] max-w-[400px] ${
            isDetail ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{
            left: 'calc(905 * var(--u))',
            top: 'calc(340 * var(--u))',
            width: 'calc(400 * var(--u))',
          }}
        >
          {activeItem && (
            <>
              <div
                className="font-medium tracking-[0.32em] text-[#5E755F] uppercase transition-all duration-500"
                style={{
                  fontSize: 'max(8px, calc(9.5 * var(--u)))',
                  opacity: isDetail ? 1 : 0,
                  transform: isDetail ? 'none' : 'translateY(calc(18 * var(--u)))',
                }}
              >
                {activeItem.category}
              </div>
              <h2
                className="font-medium tracking-[-0.025em] text-[#2F4534] transition-all duration-500"
                style={{
                  fontSize: 'max(20px, calc(34 * var(--u)))',
                  lineHeight: 1.1,
                  marginTop: 'calc(12 * var(--u))',
                  marginBottom: 'calc(14 * var(--u))',
                  opacity: isDetail ? 1 : 0,
                  transform: isDetail ? 'none' : 'translateY(calc(18 * var(--u)))',
                  transitionDelay: '0.06s',
                }}
              >
                {activeColor.name} {activeItem.kind}
              </h2>
              <p
                className="text-[#5E755F] transition-all duration-500"
                style={{
                  fontSize: 'max(12px, calc(14 * var(--u)))',
                  lineHeight: 1.6,
                  opacity: isDetail ? 1 : 0,
                  transform: isDetail ? 'none' : 'translateY(calc(18 * var(--u)))',
                  transitionDelay: '0.12s',
                }}
              >
                {activeItem.description}
              </p>

              {/* 4 Colour swatches */}
              <div
                role="radiogroup"
                aria-label="Colour"
                className="flex items-center transition-all duration-500"
                style={{
                  gap: 'calc(14 * var(--u))',
                  marginTop: 'calc(24 * var(--u))',
                  marginBottom: 'calc(28 * var(--u))',
                  opacity: isDetail ? 1 : 0,
                  transform: isDetail ? 'none' : 'translateY(calc(18 * var(--u)))',
                  transitionDelay: '0.18s',
                }}
              >
                {COLORS.map((c) => {
                  const selected = rows[openIdx!] === c.row;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={c.name}
                      onClick={() => handleSwatch(c.row)}
                      className="relative rounded-full transition-transform hover:scale-105"
                      style={{
                        width: 'max(18px, calc(24 * var(--u)))',
                        height: 'max(18px, calc(24 * var(--u)))',
                        backgroundColor: c.hex,
                        boxShadow: selected
                          ? '0 0 0 4px #F9F2E9, 0 0 0 5px rgba(47,69,52,0.75)'
                          : 'inset 0 0 0 1px rgba(47,69,52,0.16)',
                      }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddToBag}
                className="border-b border-[#2F4534] pb-1 font-medium tracking-[0.32em] text-[#2F4534] uppercase transition-all duration-500 hover:opacity-70"
                style={{
                  fontSize: 'max(8px, calc(9.5 * var(--u)))',
                  opacity: isDetail ? 1 : 0,
                  transform: isDetail ? 'none' : 'translateY(calc(18 * var(--u)))',
                  transitionDelay: '0.24s',
                }}
              >
                {addedFeedback ? 'ADDED TO BAG ✓' : 'ADD TO BAG →'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom-left Index + rolling number */}
      <div
        className="pointer-events-none absolute z-20 flex items-center"
        style={{ left: 'calc(46 * var(--n))', bottom: 'calc(42 * var(--n))' }}
      >
        <div
          className="overflow-hidden font-extralight tracking-[-0.04em] text-[#2F4534] tabular-nums"
          style={{ fontSize: 'max(30px, calc(50 * var(--n)))', height: '1em', lineHeight: 1 }}
        >
          <div
            className="transition-transform duration-500"
            style={{
              transform: rollingOut ? 'translateY(-110%)' : 'translateY(0%)',
              transitionTimingFunction: 'cubic-bezier(.65,0,.35,1)',
            }}
          >
            {displayNum}
          </div>
        </div>
        <div
          className="bg-[#2F4534]/40"
          style={{
            width: 1,
            height: 'calc(28 * var(--n))',
            marginLeft: 'calc(20 * var(--n))',
            marginRight: 'calc(20 * var(--n))',
          }}
        />
        <div
          className="relative font-medium tracking-[0.32em] text-[#2F4534] uppercase"
          style={{
            fontSize: 'max(8px, calc(9.5 * var(--n)))',
            lineHeight: 1.5,
            minWidth: '16em',
          }}
        >
          <div
            className="transition-all duration-450"
            style={{
              opacity: isDetail ? 0 : 1,
              transform: isDetail ? 'translateY(-8px)' : 'none',
            }}
          >
            <div>{targetLabelKind}</div>
            <div>COLLECTION</div>
          </div>
          <div
            className="absolute inset-0 transition-all duration-450"
            style={{
              opacity: isDetail ? 1 : 0,
              transform: isDetail ? 'none' : 'translateY(8px)',
            }}
          >
            <div>CHOOSE</div>
            <div>A COLOUR</div>
          </div>
        </div>
      </div>

      {/* Bottom-centre hint */}
      <div
        className="pointer-events-none absolute left-1/2 z-20 hidden -translate-x-1/2 items-center gap-3 font-medium tracking-[0.32em] text-[#2F4534] uppercase sm:flex"
        style={{
          bottom: 'calc(48 * var(--n))',
          fontSize: 'max(8px, calc(9.5 * var(--n)))',
        }}
      >
        <svg
          viewBox="0 0 11 16"
          className="h-4 w-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          aria-hidden="true"
        >
          <path d="M5.5 1v13M1.5 10l4 4 4-4" />
        </svg>
        DRAG OR CLICK AN ITEM
      </div>
    </section>
  );
}
