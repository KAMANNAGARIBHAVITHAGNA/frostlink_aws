'use client';

interface FlakeSpec {
  id: number;
  left: string;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  sway: number;
  crystal: boolean;
  blur: number;
}

// Deterministic array avoids React SSR hydration mismatches while looking completely organic.
const FLAKES: FlakeSpec[] = [
  { id: 1, left: '4%', size: 18, opacity: 0.55, duration: 15, delay: -2, sway: 28, crystal: true, blur: 0 },
  { id: 2, left: '9%', size: 7, opacity: 0.35, duration: 20, delay: -11, sway: 18, crystal: false, blur: 1 },
  { id: 3, left: '14%', size: 14, opacity: 0.48, duration: 17, delay: -5, sway: 24, crystal: true, blur: 0 },
  { id: 4, left: '19%', size: 5, opacity: 0.28, duration: 24, delay: -14, sway: 14, crystal: false, blur: 1 },
  { id: 5, left: '25%', size: 22, opacity: 0.32, duration: 19, delay: -8, sway: 32, crystal: true, blur: 0.5 },
  { id: 6, left: '31%', size: 8, opacity: 0.42, duration: 16, delay: -3, sway: 20, crystal: false, blur: 0 },
  { id: 7, left: '37%', size: 15, opacity: 0.45, duration: 21, delay: -16, sway: 22, crystal: true, blur: 0 },
  { id: 8, left: '42%', size: 6, opacity: 0.3, duration: 25, delay: -7, sway: 16, crystal: false, blur: 1 },
  { id: 9, left: '48%', size: 20, opacity: 0.38, duration: 18, delay: -12, sway: 26, crystal: true, blur: 0 },
  { id: 10, left: '53%', size: 9, opacity: 0.34, duration: 22, delay: -4, sway: 18, crystal: false, blur: 0.5 },
  { id: 11, left: '58%', size: 16, opacity: 0.5, duration: 14, delay: -9, sway: 30, crystal: true, blur: 0 },
  { id: 12, left: '63%', size: 5, opacity: 0.26, duration: 26, delay: -18, sway: 12, crystal: false, blur: 1 },
  { id: 13, left: '68%', size: 24, opacity: 0.36, duration: 20, delay: -6, sway: 28, crystal: true, blur: 0.4 },
  { id: 14, left: '73%', size: 8, opacity: 0.45, duration: 15, delay: -1, sway: 22, crystal: false, blur: 0 },
  { id: 15, left: '78%', size: 14, opacity: 0.42, duration: 18, delay: -13, sway: 20, crystal: true, blur: 0 },
  { id: 16, left: '83%', size: 6, opacity: 0.32, duration: 23, delay: -10, sway: 16, crystal: false, blur: 1 },
  { id: 17, left: '88%', size: 19, opacity: 0.48, duration: 16, delay: -15, sway: 26, crystal: true, blur: 0 },
  { id: 18, left: '93%', size: 7, opacity: 0.38, duration: 19, delay: -5, sway: 18, crystal: false, blur: 0.5 },
  { id: 19, left: '97%', size: 13, opacity: 0.35, duration: 22, delay: -17, sway: 24, crystal: true, blur: 0 },
  { id: 20, left: '22%', size: 11, opacity: 0.38, duration: 21, delay: -19, sway: 19, crystal: true, blur: 0 },
  { id: 21, left: '45%', size: 10, opacity: 0.4, duration: 17, delay: -14, sway: 25, crystal: false, blur: 0 },
  { id: 22, left: '71%', size: 12, opacity: 0.44, duration: 15, delay: -7, sway: 20, crystal: true, blur: 0 },
  { id: 23, left: '16%', size: 6, opacity: 0.32, duration: 20, delay: -2, sway: 14, crystal: false, blur: 0.5 },
  { id: 24, left: '85%', size: 9, opacity: 0.35, duration: 23, delay: -8, sway: 22, crystal: false, blur: 0 },
];

function CrystalSvg({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="snowflake-spin"
    >
      <g stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
        <line x1="12" y1="2" x2="12" y2="22" />
        <line x1="3.34" y1="7" x2="20.66" y2="17" />
        <line x1="20.66" y1="7" x2="3.34" y2="17" />
        {/* Delicate crystal branches */}
        <path d="M12 5.2 L9.8 3.6 M12 5.2 L14.2 3.6" />
        <path d="M12 18.8 L9.8 20.4 M12 18.8 L14.2 20.4" />
        <path d="M6.2 8.7 L5.8 6.1 M6.2 8.7 L3.8 9.8" />
        <path d="M17.8 15.3 L18.2 17.9 M17.8 15.3 L20.2 14.2" />
        <path d="M17.8 8.7 L18.2 6.1 M17.8 8.7 L20.2 9.8" />
        <path d="M6.2 15.3 L5.8 17.9 M6.2 15.3 L3.8 14.2" />
      </g>
    </svg>
  );
}

export function SnowfallCanvas() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className="snowflake-fall absolute -top-8 text-[#7D9B7E]"
          style={
            {
              left: flake.left,
              opacity: flake.opacity * 0.72,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              filter: flake.blur ? `blur(${flake.blur}px)` : undefined,
              '--snow-sway': `${flake.sway}px`,
            } as React.CSSProperties
          }
        >
          {flake.crystal ? (
            <CrystalSvg size={flake.size} />
          ) : (
            <span
              className="block rounded-full bg-[#9CB59B]"
              style={{ width: flake.size, height: flake.size }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
