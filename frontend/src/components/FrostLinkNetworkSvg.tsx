'use client';

import { motion } from 'framer-motion';

/**
 * Warm 2D illustrated winter-relief scene for the hero section.
 * Depicts a snowy neighborhood at twilight where a volunteer van delivers
 * folded blankets from a warmly lit Donation Hub to a welcoming Night Shelter.
 */
export function FrostLinkNetworkSvg() {
  return (
    <div className="relative overflow-hidden rounded-[22px] border border-[#C9D6C3] bg-[#162C29] shadow-[0_28px_68px_-28px_rgba(47,69,52,0.38)]">
      <svg
        viewBox="0 0 640 440"
        className="block h-auto w-full"
        role="img"
        aria-label="A 2D winter night illustration showing a volunteer van carrying blankets from a warmly lit donation hub along a snowy road to a welcoming night shelter"
      >
        <defs>
          {/* Twilight sky gradient */}
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0A1722" />
            <stop offset="52%" stopColor="#142E42" />
            <stop offset="100%" stopColor="#214B5E" />
          </linearGradient>

          {/* Warm horizon glow behind the shelter */}
          <radialGradient id="warmGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#F5B86E" stopOpacity="0.48" />
            <stop offset="60%" stopColor="#F5B86E" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#F5B86E" stopOpacity="0" />
          </radialGradient>

          {/* Cool moon halo */}
          <radialGradient id="moonHalo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#E6F4F9" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#E6F4F9" stopOpacity="0" />
          </radialGradient>

          {/* Headlight beam */}
          <linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFE1A3" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#FFE1A3" stopOpacity="0" />
          </linearGradient>

          {/* Snowy hill gradients */}
          <linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#224457" />
            <stop offset="100%" stopColor="#163040" />
          </linearGradient>
          <linearGradient id="hillMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DCEAF0" />
            <stop offset="100%" stopColor="#B8D0DB" />
          </linearGradient>
          <linearGradient id="hillFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F2F7F9" />
            <stop offset="100%" stopColor="#D3E3EA" />
          </linearGradient>
          <linearGradient id="roadGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#9AB3BF" />
            <stop offset="50%" stopColor="#B3C9D4" />
            <stop offset="100%" stopColor="#95AEBA" />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect width="640" height="440" fill="url(#skyGrad)" />

        {/* Subtle twinkling stars */}
        {[
          { cx: 74, cy: 52, r: 1.4, d: 0 },
          { cx: 148, cy: 36, r: 1.1, d: 0.7 },
          { cx: 224, cy: 68, r: 1.5, d: 1.2 },
          { cx: 298, cy: 42, r: 1.2, d: 0.4 },
          { cx: 368, cy: 76, r: 1.0, d: 1.5 },
          { cx: 422, cy: 38, r: 1.4, d: 0.9 },
          { cx: 582, cy: 62, r: 1.2, d: 1.8 },
          { cx: 108, cy: 96, r: 1.0, d: 1.1 },
          { cx: 492, cy: 112, r: 1.1, d: 0.3 },
        ].map((s, i) => (
          <motion.circle
            key={i}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill="#EAF5F9"
            animate={{ opacity: [0.35, 1, 0.35] }}
            transition={{ duration: 3.2 + (i % 3) * 0.8, delay: s.d, repeat: Infinity }}
          />
        ))}

        {/* Crescent Moon with gentle halo */}
        <circle cx="526" cy="74" r="56" fill="url(#moonHalo)" />
        <g transform="translate(526, 74)">
          <circle r="20" fill="#F4F8FA" />
          <circle cx="8" cy="-5" r="18" fill="#102534" />
        </g>

        {/* Distant mountain / rolling hill */}
        <path
          d="M0,256 Q110,192 240,242 T490,218 Q570,196 640,236 L640,440 L0,440 Z"
          fill="url(#hillFar)"
        />

        {/* Back pine trees (dark evergreen silhouettes) */}
        {[
          { x: 42, y: 264, s: 0.82 },
          { x: 204, y: 260, s: 0.72 },
          { x: 232, y: 266, s: 0.92 },
          { x: 356, y: 256, s: 0.75 },
          { x: 386, y: 262, s: 0.96 },
          { x: 604, y: 262, s: 0.84 },
        ].map((t, idx) => (
          <g key={idx} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
            <rect x="-3" y="0" width="6" height="12" fill="#122731" />
            <polygon points="0,-54 -18,-18 18,-18" fill="#1C464D" />
            <polygon points="0,-38 -22,-2 22,-2" fill="#173D44" />
            {/* Snow caps */}
            <polygon points="0,-54 -9,-36 9,-36" fill="#DCECF1" opacity="0.88" />
          </g>
        ))}

        {/* Mid snow hill */}
        <path
          d="M0,292 Q160,254 320,286 T640,276 L640,440 L0,440 Z"
          fill="url(#hillMid)"
        />

        {/* Warm ambient glows around the two buildings */}
        <circle cx="118" cy="282" r="96" fill="url(#warmGlow)" />
        <circle cx="516" cy="272" r="110" fill="url(#warmGlow)" />

        {/* === LEFT BUILDING: Donation Hub === */}
        <g transform="translate(56, 224)">
          {/* Soft ground shadow */}
          <ellipse cx="62" cy="86" rx="68" ry="9" fill="#9BB5C2" opacity="0.55" />

          {/* Chimney with rising animated smoke puffs */}
          <rect x="22" y="-12" width="12" height="24" rx="2" fill="#324B5B" />
          <motion.circle
            cx="28"
            cy="-18"
            r="5"
            fill="#E9F2F5"
            animate={{ y: [-2, -32], x: [0, 10], opacity: [0.65, 0], scale: [0.8, 1.8] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.circle
            cx="28"
            cy="-18"
            r="4.5"
            fill="#E9F2F5"
            animate={{ y: [-2, -30], x: [0, 14], opacity: [0.55, 0], scale: [0.7, 1.7] }}
            transition={{ duration: 3.8, delay: 1.9, repeat: Infinity, ease: 'easeOut' }}
          />

          {/* Cabin walls */}
          <rect x="10" y="24" width="104" height="60" rx="3" fill="#2A4656" />
          <rect x="10" y="24" width="104" height="6" fill="#1E3542" />

          {/* Snow-draped pitched roof */}
          <polygon points="62,-6 -2,28 126,28" fill="#1B3240" />
          <path
            d="M-4,28 L62,-8 L128,28 C122,34 114,32 108,28 L62,2 L16,28 C10,33 2,34 -4,28 Z"
            fill="#F4F9FB"
          />

          {/* Warm glowing windows */}
          <rect x="24" y="42" width="22" height="20" rx="3" fill="#F8C87A" />
          <line x1="35" y1="42" x2="35" y2="62" stroke="#C98A3A" strokeWidth="1.5" />
          <line x1="24" y1="52" x2="46" y2="52" stroke="#C98A3A" strokeWidth="1.5" />

          <rect x="78" y="42" width="22" height="20" rx="3" fill="#F8C87A" />
          <line x1="89" y1="42" x2="89" y2="62" stroke="#C98A3A" strokeWidth="1.5" />
          <line x1="78" y1="52" x2="100" y2="52" stroke="#C98A3A" strokeWidth="1.5" />

          {/* Wooden door */}
          <rect x="53" y="50" width="18" height="34" rx="2" fill="#8C5A34" />
          <circle cx="67" cy="68" r="1.8" fill="#F8C87A" />

          {/* Stacked blanket bundles beside door */}
          <rect x="18" y="74" width="22" height="5" rx="2" fill="#4CD4A0" />
          <rect x="19" y="69" width="20" height="5" rx="2" fill="#D98245" />
          <rect x="21" y="64" width="16" height="5" rx="2" fill="#F4F9FB" />

          {/* Subtle clean sign */}
          <rect x="20" y="96" width="84" height="20" rx="10" fill="#0E212E" opacity="0.92" />
          <text
            x="62"
            y="109.5"
            textAnchor="middle"
            fill="#E7F3F7"
            fontSize="9.5"
            fontWeight="600"
          >
            Donation Hub
          </text>
        </g>

        {/* === RIGHT BUILDING: Night Shelter === */}
        <g transform="translate(442, 206)">
          {/* Soft ground shadow */}
          <ellipse cx="74" cy="100" rx="80" ry="10" fill="#9BB5C2" opacity="0.55" />

          {/* Chimney with gentle smoke */}
          <rect x="108" y="-8" width="13" height="28" rx="2" fill="#324B5B" />
          <motion.circle
            cx="114"
            cy="-14"
            r="5.5"
            fill="#E9F2F5"
            animate={{ y: [-2, -34], x: [0, -10], opacity: [0.65, 0], scale: [0.8, 1.9] }}
            transition={{ duration: 4.1, delay: 0.5, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.circle
            cx="114"
            cy="-14"
            r="4.5"
            fill="#E9F2F5"
            animate={{ y: [-2, -32], x: [0, -14], opacity: [0.55, 0], scale: [0.7, 1.7] }}
            transition={{ duration: 4.1, delay: 2.5, repeat: Infinity, ease: 'easeOut' }}
          />

          {/* Main shelter body */}
          <rect x="10" y="26" width="128" height="72" rx="4" fill="#23484F" />
          <rect x="10" y="26" width="128" height="7" fill="#18353B" />

          {/* Snow-covered roof */}
          <polygon points="74,-12 -4,30 152,30" fill="#162F38" />
          <path
            d="M-6,30 L74,-14 L154,30 C147,36 138,34 132,30 L74,-3 L16,30 C9,35 0,36 -6,30 Z"
            fill="#F6FAFC"
          />

          {/* Heart emblem on gable (warm NGO touch) */}
          <path
            d="M74,17 C74,17 65,11 65,6.5 C65,3.5 67.5,1.5 70,1.5 C71.8,1.5 73.2,2.6 74,3.8 C74.8,2.6 76.2,1.5 78,1.5 C80.5,1.5 83,3.5 83,6.5 C83,11 74,17 74,17 Z"
            fill="#F4A261"
          />

          {/* Warm glowing shelter windows */}
          {[24, 98].map((wx) => (
            <g key={wx}>
              <rect x={wx} y="48" width="26" height="24" rx="3" fill="#FFD282" />
              <line x1={wx + 13} y1="48" x2={wx + 13} y2="72" stroke="#C98A3A" strokeWidth="1.5" />
              <line x1={wx} y1="60" x2={wx + 26} y2="60" stroke="#C98A3A" strokeWidth="1.5" />
            </g>
          ))}

          {/* Welcoming lit double doorway */}
          <rect x="61" y="54" width="26" height="44" rx="3" fill="#8C5A34" />
          <rect x="66" y="61" width="16" height="14" rx="2" fill="#FFE0A3" />
          <circle cx="82" cy="81" r="1.8" fill="#FFD282" />

          {/* Clean porch lamp */}
          <circle cx="54" cy="58" r="3" fill="#FFE6B0" />
          <circle cx="94" cy="58" r="3" fill="#FFE6B0" />

          {/* Subtle clean sign */}
          <rect x="28" y="110" width="92" height="20" rx="10" fill="#0E212E" opacity="0.92" />
          <text
            x="74"
            y="123.5"
            textAnchor="middle"
            fill="#AEE8D1"
            fontSize="9.5"
            fontWeight="600"
          >
            Night Shelter
          </text>
        </g>

        {/* Front snow bank */}
        <path
          d="M0,336 Q180,316 320,336 T640,328 L640,440 L0,440 Z"
          fill="url(#hillFront)"
        />

        {/* Winding snowy road connecting Hub to Shelter */}
        <path
          d="M0,362 C150,350 220,378 340,362 C450,346 530,360 640,350 L640,382 C520,392 450,378 340,392 C220,408 145,382 0,392 Z"
          fill="url(#roadGrad)"
        />
        {/* Subtle dashed lane highlight */}
        <path
          d="M8,376 C150,366 220,392 340,376 C450,362 530,374 632,366"
          fill="none"
          stroke="#EAF4F8"
          strokeWidth="2"
          strokeDasharray="10 12"
          opacity="0.7"
        />

        {/* Small warm wooden street lamps along the path */}
        {[246, 396].map((lx) => (
          <g key={lx} transform={`translate(${lx}, 330)`}>
            <rect x="-1.5" y="0" width="3" height="28" fill="#294252" />
            <circle cx="0" cy="-2" r="14" fill="url(#warmGlow)" />
            <circle cx="0" cy="-2" r="3.5" fill="#FFE2A3" />
          </g>
        ))}

        {/* === ANIMATED VOLUNTEER DELIVERY VAN gliding smoothly from Hub -> Shelter === */}
        <motion.g
          initial={{ x: 165, y: 332 }}
          animate={{ x: [160, 382, 382, 160], y: [336, 326, 326, 336] }}
          transition={{
            duration: 9,
            times: [0, 0.58, 0.78, 1],
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Soft ground shadow */}
          <ellipse cx="40" cy="36" rx="38" ry="5" fill="#6F8C99" opacity="0.45" />

          {/* Warm headlight cone */}
          <polygon points="74,20 132,6 132,36 74,28" fill="url(#beamGrad)" />

          {/* Van body */}
          <rect x="4" y="6" width="52" height="26" rx="5" fill="#1E6B52" />
          <path d="M52,11 L68,11 L75,20 L75,32 L52,32 Z" fill="#1B5A47" />
          {/* Roof snow trim */}
          <path d="M8,6 Q28,2 50,6" stroke="#F4F9FB" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          {/* Cab window */}
          <path d="M56,14 L65,14 L70,21 L56,21 Z" fill="#BCE3EC" />

          {/* Tiny folded blanket icon badge on van side */}
          <rect x="16" y="13" width="24" height="4.5" rx="2" fill="#F4F9FB" />
          <rect x="16" y="18.5" width="24" height="4.5" rx="2" fill="#F5B86E" />

          {/* Warm headlight dot */}
          <circle cx="74" cy="24" r="2.6" fill="#FFE6A8" />

          {/* Wheels */}
          <circle cx="20" cy="32" r="7" fill="#132530" />
          <circle cx="20" cy="32" r="3" fill="#B8D0DB" />
          <circle cx="62" cy="32" r="7" fill="#132530" />
          <circle cx="62" cy="32" r="3" fill="#B8D0DB" />
        </motion.g>

        {/* Foreground evergreen tree framing right edge */}
        <g transform="translate(612, 368)">
          <rect x="-4" y="0" width="8" height="22" fill="#10252F" />
          <polygon points="0,-68 -24,-22 24,-22" fill="#1C494E" />
          <polygon points="0,-46 -28,2 28,2" fill="#153A40" />
          <polygon points="0,-68 -12,-46 12,-46" fill="#F2F7F9" opacity="0.92" />
        </g>

        {/* Foreground drifting snowflakes inside scene */}
        {[
          { cx: 88, cy: 148, r: 2.2, dur: 6.2 },
          { cx: 210, cy: 118, r: 2.6, dur: 7.4 },
          { cx: 318, cy: 162, r: 1.9, dur: 5.8 },
          { cx: 430, cy: 126, r: 2.4, dur: 6.8 },
          { cx: 564, cy: 170, r: 2.0, dur: 6.1 },
          { cx: 144, cy: 192, r: 1.7, dur: 7.0 },
          { cx: 374, cy: 214, r: 2.1, dur: 6.5 },
        ].map((f, idx) => (
          <motion.circle
            key={idx}
            cx={f.cx}
            cy={f.cy}
            r={f.r}
            fill="#FFFFFF"
            opacity="0.72"
            animate={{ y: [0, 120], x: [0, idx % 2 === 0 ? 12 : -12], opacity: [0.75, 0] }}
            transition={{ duration: f.dur, delay: idx * 0.7, repeat: Infinity, ease: 'linear' }}
          />
        ))}

        {/* Clean, human floating caption */}
        <g transform="translate(132, 396)">
          <rect width="376" height="30" rx="15" fill="#0E212E" opacity="0.94" />
          <circle cx="18" cy="15" r="4.5" fill="#4CD4A0" />
          <text x="31" y="19" fill="#ECF5F8" fontSize="11" fontWeight="500">
            10 blankets reserved · Volunteer delivering to Northgate Shelter
          </text>
        </g>
      </svg>
    </div>
  );
}
