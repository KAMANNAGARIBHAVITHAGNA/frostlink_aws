'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Home, ShieldCheck, Truck, Warehouse } from 'lucide-react';

interface StoryChapter {
  index: number;
  label: string;
  title: string;
  body: string;
  caption: string;
  accent: string;
  Icon: typeof Warehouse;
}

const CHAPTERS: StoryChapter[] = [
  {
    index: 0,
    label: 'Frame 01 · Evening',
    title: 'Ten clean blankets are folded and ready at the hub.',
    body: 'Before night falls, coordinators log each clean blanket at Central Hub—and set aside torn or damp items so volunteers only pick up warmth that can actually be used.',
    caption: 'Central Hub · 10 clean blankets ready for pickup',
    accent: '#4CD4A0',
    Icon: Warehouse,
  },
  {
    index: 1,
    label: 'Frame 02 · After dusk',
    title: 'Northgate Night Shelter puts out an urgent call.',
    body: 'As temperatures dip, the shelter updates tonight’s shared board so everyone nearby sees the exact number needed and when intake closes—no frantic phone trees required.',
    caption: 'Northgate Shelter · 10 blankets needed tonight',
    accent: '#F5B86E',
    Icon: Home,
  },
  {
    index: 2,
    label: 'Frame 03 · Same second',
    title: 'Two volunteers reach for the last bundle together.',
    body: 'One request is confirmed right away with a pickup code. The second volunteer gets a calm, polite note that the blankets are already spoken for—saving a wasted trip in the freezing wind.',
    caption: '1 pickup confirmed · 2nd claim paused politely',
    accent: '#F5B86E',
    Icon: ShieldCheck,
  },
  {
    index: 3,
    label: 'Frame 04 · On the road',
    title: 'The confirmed volunteer drives warmth across town.',
    body: 'The blankets stay exclusively held for that volunteer while they travel through the snow. The shelter sees the pickup is on its way—no guessing, no double promises.',
    caption: 'Volunteer on the road · 10 blankets en route',
    accent: '#4CD4A0',
    Icon: Truck,
  },
  {
    index: 4,
    label: 'Frame 05 · Before midnight',
    title: 'Delivered safely. Every blanket accounted for.',
    body: 'When the van pulls up to the lit porch, the delivery is marked complete. Both the hub count and the shelter need update together—leaving a clear record for the whole team.',
    caption: 'Delivered · 10 blankets arrived at Northgate Shelter',
    accent: '#4CD4A0',
    Icon: Heart,
  },
];

// Deterministic snow particles inside the panoramic viewBox (1440 x 820)
const SCENE_SNOW = Array.from({ length: 34 }, (_, i) => ({
  cx: ((i * 197) % 1400) + 20,
  cy: ((i * 113) % 520) - 20,
  r: 1.4 + (i % 4) * 0.75,
  dur: 6.5 + (i % 5) * 1.3,
  drift: i % 2 === 0 ? 18 : -18,
  delay: (i % 7) * 0.85,
  opacity: 0.35 + (i % 4) * 0.14,
}));

function RealisticWinterPanorama({ frame }: { frame: number }) {
  // Smooth van travel across the full 1440px panoramic road
  const vanX = frame <= 1 ? 268 : frame === 2 ? 320 : frame === 3 ? 650 : 940;
  const vanY = frame <= 1 ? 560 : frame === 2 ? 556 : frame === 3 ? 548 : 542;

  const hubLight = frame === 0 || frame === 2 ? 0.92 : 0.45;
  const shelterLight = frame === 1 || frame === 4 ? 0.98 : 0.48;
  const showDuplicateNote = frame === 2;
  const showDeliveredBadge = frame === 4;
  const showBlanketsAtHub = frame < 3;
  const showHeadlights = frame >= 2 && frame <= 4;

  // Sky shifts gently from dusk slate (frame 0) -> deep night -> warm dawn-hinted arrival (frame 4)
  const skyTop = frame === 0 ? '#163042' : frame === 4 ? '#153644' : '#0B1D29';
  const skyMid = frame === 0 ? '#244A5E' : frame === 4 ? '#23515B' : '#163447';
  const skyLow = frame === 0 ? '#3E6B75' : frame === 4 ? '#3E7370' : '#264E5C';

  return (
    <svg
      viewBox="0 0 1440 820"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      role="img"
      aria-label={CHAPTERS[frame].caption}
    >
      <defs>
        <linearGradient id="panoSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="52%" stopColor={skyMid} />
          <stop offset="100%" stopColor={skyLow} />
        </linearGradient>

        {/* Soft atmospheric mist along mountain horizon */}
        <linearGradient id="horizonMist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B8D4D8" stopOpacity="0" />
          <stop offset="100%" stopColor="#DCEBE9" stopOpacity="0.32" />
        </linearGradient>

        {/* Warm lantern / window light pool */}
        <radialGradient id="amberLightPool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FFD88D" stopOpacity="0.62" />
          <stop offset="45%" stopColor="#F4B263" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#F4B263" stopOpacity="0" />
        </radialGradient>

        {/* Soft light cast onto snow below windows */}
        <radialGradient id="snowReflect" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FDE2A8" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#FDE2A8" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="panoMoonHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#F0F8FA" stopOpacity="0.38" />
          <stop offset="55%" stopColor="#B9DCE4" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#B9DCE4" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="vanBeam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFE6A8" stopOpacity="0.58" />
          <stop offset="65%" stopColor="#FFE6A8" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#FFE6A8" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="mtnFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2A4D5B" />
          <stop offset="100%" stopColor="#1B3642" />
        </linearGradient>
        <linearGradient id="mtnMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#21424E" />
          <stop offset="100%" stopColor="#162F39" />
        </linearGradient>
        <linearGradient id="snowMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E4EFF1" />
          <stop offset="100%" stopColor="#C1D6DC" />
        </linearGradient>
        <linearGradient id="snowFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5F9FA" />
          <stop offset="100%" stopColor="#D3E2E7" />
        </linearGradient>
        <linearGradient id="roadSurface" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8AA3AF" />
          <stop offset="100%" stopColor="#A6BEC9" />
        </linearGradient>
        <linearGradient id="woodCabin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2E4B57" />
          <stop offset="100%" stopColor="#1E353F" />
        </linearGradient>
        <linearGradient id="woodShelter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#284C48" />
          <stop offset="100%" stopColor="#1A3533" />
        </linearGradient>
      </defs>

      {/* Atmospheric Twilight Sky */}
      <rect width="1440" height="820" fill="url(#panoSky)" />

      {/* Soft twinkling stars */}
      {[
        { x: 112, y: 84, r: 1.4 },
        { x: 248, y: 62, r: 1.1 },
        { x: 386, y: 118, r: 1.5 },
        { x: 520, y: 72, r: 1.2 },
        { x: 660, y: 104, r: 1.0 },
        { x: 790, y: 58, r: 1.4 },
        { x: 920, y: 92, r: 1.1 },
        { x: 1060, y: 68, r: 1.3 },
        { x: 1295, y: 88, r: 1.5 },
        { x: 1365, y: 142, r: 1.1 },
        { x: 185, y: 158, r: 1.0 },
        { x: 615, y: 162, r: 1.2 },
      ].map((s, idx) => (
        <motion.circle
          key={idx}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#F2F8FA"
          animate={{ opacity: [0.3, 0.95, 0.3] }}
          transition={{ duration: 3.4 + (idx % 3) * 0.9, delay: idx * 0.25, repeat: Infinity }}
        />
      ))}

      {/* Subtle Crescent Moon with realistic atmospheric halo */}
      <circle cx="1180" cy="138" r="112" fill="url(#panoMoonHalo)" />
      <g transform="translate(1180, 138)">
        <circle r="36" fill="#F4F8FA" />
        <circle cx="14" cy="-9" r="32" fill={skyTop} />
      </g>

      {/* Distant snow-capped mountain range */}
      <path
        d="M0,418 L140,304 L270,378 L430,276 L610,382 L780,292 L950,368 L1130,264 L1310,356 L1440,302 L1440,820 L0,820 Z"
        fill="url(#mtnFar)"
      />
      {/* Highlighted moonlit snow ridges */}
      <path d="M430,276 L478,314 L426,318 L398,302 Z" fill="#89AEB8" opacity="0.24" />
      <path d="M1130,264 L1190,308 L1128,318 L1086,294 Z" fill="#89AEB8" opacity="0.28" />
      <path d="M780,292 L826,326 L776,332 L748,314 Z" fill="#89AEB8" opacity="0.2" />

      {/* Low mist hugging the base of the mountains */}
      <rect x="0" y="340" width="1440" height="160" fill="url(#horizonMist)" />

      {/* Rolling pine hill silhouette */}
      <path
        d="M0,468 Q220,398 460,446 T960,420 Q1220,396 1440,448 L1440,820 L0,820 Z"
        fill="url(#mtnMid)"
      />

      {/* Forest tree line with realistic multi-tier snow-dusted pines */}
      {[
        { x: 58, y: 472, s: 1.05 },
        { x: 108, y: 480, s: 0.78 },
        { x: 432, y: 468, s: 0.92 },
        { x: 472, y: 478, s: 1.12 },
        { x: 518, y: 476, s: 0.72 },
        { x: 642, y: 462, s: 0.86 },
        { x: 682, y: 470, s: 1.06 },
        { x: 842, y: 458, s: 0.95 },
        { x: 888, y: 466, s: 0.74 },
        { x: 1326, y: 466, s: 1.1 },
        { x: 1384, y: 478, s: 0.88 },
      ].map((t, i) => (
        <g key={i} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
          <rect x="-4" y="0" width="8" height="22" fill="#0F232B" />
          <polygon points="0,-96 -26,-52 26,-52" fill="#1C4649" />
          <polygon points="0,-72 -34,-26 34,-26" fill="#173D40" />
          <polygon points="0,-46 -40,2 40,2" fill="#133336" />
          {/* Snow dusted on upper boughs */}
          <polygon points="0,-96 -14,-72 14,-72" fill="#DFEEF2" opacity="0.88" />
          <path d="M-20,-50 Q0,-44 20,-50 L14,-44 Q0,-40 -14,-44 Z" fill="#D5E7EC" opacity="0.72" />
          <path d="M-26,-24 Q0,-17 26,-24 L18,-18 Q0,-13 -18,-18 Z" fill="#CBE0E6" opacity="0.62" />
        </g>
      ))}

      {/* Midground snowy slope where both buildings sit cleanly */}
      <path
        d="M0,518 Q360,478 720,506 T1440,488 L1440,820 L0,820 Z"
        fill="url(#snowMid)"
      />

      {/* Ambient window light pools */}
      <motion.circle
        cx="256"
        cy="474"
        r="195"
        fill="url(#amberLightPool)"
        animate={{ opacity: hubLight }}
        transition={{ duration: 0.65 }}
      />
      <motion.circle
        cx="1118"
        cy="462"
        r="220"
        fill="url(#amberLightPool)"
        animate={{ opacity: shelterLight }}
        transition={{ duration: 0.65 }}
      />

      {/* === LEFT BUILDING: Central Hub (Detailed Timber Lodge) === */}
      <g transform="translate(132, 366)">
        <ellipse cx="124" cy="162" rx="142" ry="15" fill="#9BB5BE" opacity="0.58" />
        {/* Warm light cast on snow in front */}
        <ellipse cx="124" cy="164" rx="115" ry="18" fill="url(#snowReflect)" opacity={hubLight} />

        {/* Stone chimney + animated rising smoke */}
        <rect x="44" y="-14" width="24" height="46" rx="3" fill="#465D68" />
        <rect x="40" y="-18" width="32" height="7" rx="2" fill="#DCE9EE" />
        {[0, 1.5, 3].map((d, idx) => (
          <motion.circle
            key={idx}
            cx="56"
            cy="-24"
            r={8 + idx * 2}
            fill="#ECF3F5"
            animate={{ y: [-4, -56], x: [0, 22 + idx * 6], opacity: [0.5, 0], scale: [0.8, 2.2] }}
            transition={{ duration: 4.5, delay: d, repeat: Infinity, ease: 'easeOut' }}
          />
        ))}

        {/* Cabin main body + subtle clapboard lines */}
        <rect x="20" y="48" width="208" height="114" rx="4" fill="url(#woodCabin)" />
        {[68, 86, 104, 122, 140].map((ly) => (
          <line key={ly} x1="20" y1={ly} x2="228" y2={ly} stroke="#192D36" strokeWidth="1" opacity="0.45" />
        ))}
        {/* Eave shadow */}
        <rect x="20" y="48" width="208" height="10" fill="#13232B" opacity="0.55" />

        {/* Pitched roof with thick layered snow cap */}
        <polygon points="124,-10 -8,54 256,54" fill="#192D36" />
        <path
          d="M-12,54 L124,-14 L260,54 C250,65 234,62 222,54 L124,6 L26,54 C14,62 -2,65 -12,54 Z"
          fill="#F5F9FA"
        />

        {/* Mullioned glowing windows */}
        {[48, 152].map((wx) => (
          <g key={wx}>
            <rect x={wx - 3} y="82" width="50" height="44" rx="4" fill="#14262E" />
            <rect
              x={wx}
              y="85"
              width="44"
              height="38"
              rx="3"
              fill={frame === 0 ? '#FFE29D' : '#F2BD6D'}
            />
            <line x1={wx + 22} y1="85" x2={wx + 22} y2="123" stroke="#C58B3B" strokeWidth="2.5" />
            <line x1={wx} y1="104" x2={wx + 44} y2="104" stroke="#C58B3B" strokeWidth="2.5" />
            {/* Snow sill */}
            <rect x={wx - 4} y="122" width="52" height="5" rx="2.5" fill="#EBF3F6" />
          </g>
        ))}

        {/* Arched timber door + hanging lantern */}
        <rect x="106" y="96" width="36" height="66" rx="4" fill="#7D4E2D" />
        <rect x="114" y="106" width="20" height="18" rx="2" fill="#FFE0A3" opacity="0.9" />
        <circle cx="135" cy="134" r="2.8" fill="#FFD98C" />
        {/* Porch lantern */}
        <circle cx="98" cy="104" r="4" fill="#FFE7AE" />
        <circle cx="98" cy="104" r="18" fill="url(#amberLightPool)" opacity="0.7" />

        {/* Stacked folded blankets on the porch (before van departs) */}
        <motion.g
          animate={{ opacity: showBlanketsAtHub ? 1 : 0, y: showBlanketsAtHub ? 0 : 8 }}
          transition={{ duration: 0.45 }}
        >
          <rect x="40" y="150" width="44" height="9" rx="3" fill="#4CD4A0" />
          <rect x="42" y="141" width="40" height="9" rx="3" fill="#E69A5C" />
          <rect x="45" y="132" width="34" height="9" rx="3" fill="#F4F8FA" />
        </motion.g>
      </g>

      {/* === RIGHT BUILDING: Northgate Night Shelter === */}
      <g transform="translate(968, 340)">
        <ellipse cx="150" cy="186" rx="166" ry="17" fill="#9BB5BE" opacity="0.58" />
        <ellipse cx="150" cy="188" rx="140" ry="20" fill="url(#snowReflect)" opacity={shelterLight} />

        {/* Chimney + smoke */}
        <rect x="220" y="-12" width="26" height="52" rx="3" fill="#465D68" />
        <rect x="216" y="-16" width="34" height="7" rx="2" fill="#DCE9EE" />
        {[0.4, 2.0].map((d, idx) => (
          <motion.circle
            key={idx}
            cx="233"
            cy="-22"
            r={9 + idx * 2}
            fill="#ECF3F5"
            animate={{ y: [-4, -58], x: [0, -24 - idx * 6], opacity: [0.5, 0], scale: [0.8, 2.3] }}
            transition={{ duration: 4.6, delay: d, repeat: Infinity, ease: 'easeOut' }}
          />
        ))}

        {/* Shelter walls + clapboard */}
        <rect x="22" y="52" width="256" height="134" rx="5" fill="url(#woodShelter)" />
        {[74, 94, 114, 134, 154, 174].map((ly) => (
          <line key={ly} x1="22" y1={ly} x2="278" y2={ly} stroke="#162D2B" strokeWidth="1" opacity="0.45" />
        ))}
        <rect x="22" y="52" width="256" height="12" fill="#132625" opacity="0.52" />

        {/* Roof + heavy snow drape */}
        <polygon points="150,-16 -10,58 310,58" fill="#152B2A" />
        <path
          d="M-14,58 L150,-20 L314,58 C302,70 284,68 272,58 L150,2 L28,58 C16,68 -2,70 -14,58 Z"
          fill="#F6FAFB"
        />

        {/* Warm heart emblem on gable */}
        <motion.g
          transform="translate(150, 26)"
          animate={{ scale: frame === 1 || frame === 4 ? 1.24 : 1 }}
          transition={{ duration: 0.55 }}
        >
          <path
            d="M0,15 C0,15 -14,5 -14,-2.5 C-14,-7.5 -10,-11 -6,-11 C-3.2,-11 -1.2,-9 0,-7 C1.2,-9 3.2,-11 6,-11 C10,-11 14,-7.5 14,-2.5 C14,5 0,15 0,15 Z"
            fill={frame === 4 ? '#4CD4A0' : '#F4A261'}
          />
        </motion.g>

        {/* Large welcoming windows */}
        {[50, 200].map((wx) => (
          <g key={wx}>
            <rect x={wx - 3} y="92" width="56" height="48" rx="4" fill="#122726" />
            <rect
              x={wx}
              y="95"
              width="50"
              height="42"
              rx="3"
              fill={frame === 1 || frame === 4 ? '#FFE4A3' : '#F2BC6B'}
            />
            <line x1={wx + 25} y1="95" x2={wx + 25} y2="137" stroke="#C58B3B" strokeWidth="2.5" />
            <line x1={wx} y1="116" x2={wx + 50} y2="116" stroke="#C58B3B" strokeWidth="2.5" />
            <rect x={wx - 4} y="136" width="58" height="5.5" rx="2.5" fill="#EBF3F6" />
          </g>
        ))}

        {/* Double welcoming porch doorway */}
        <rect x="124" y="102" width="52" height="84" rx="4" fill="#7D4E2D" />
        <rect x="132" y="114" width="16" height="28" rx="2" fill="#FFE0A3" opacity="0.92" />
        <rect x="152" y="114" width="16" height="28" rx="2" fill="#FFE0A3" opacity="0.92" />
        <circle cx="114" cy="112" r="4" fill="#FFE7AE" />
        <circle cx="186" cy="112" r="4" fill="#FFE7AE" />
        <circle cx="114" cy="112" r="18" fill="url(#amberLightPool)" opacity="0.7" />
        <circle cx="186" cy="112" r="18" fill="url(#amberLightPool)" opacity="0.7" />
      </g>

      {/* Street lamps along the snowy lane */}
      {[560, 868].map((lx) => (
        <g key={lx} transform={`translate(${lx}, 526)`}>
          <rect x="-2.5" y="-56" width="5" height="72" rx="2" fill="#2A4452" />
          <path d="M-12,-54 Q0,-64 12,-54 Z" fill="#1C303B" />
          <circle cx="0" cy="-48" r="36" fill="url(#amberLightPool)" opacity="0.85" />
          <circle cx="0" cy="-48" r="5" fill="#FFE8B5" />
        </g>
      ))}

      {/* Front sweeping snowy bank */}
      <path
        d="M0,596 Q380,564 740,592 T1440,574 L1440,820 L0,820 Z"
        fill="url(#snowFront)"
      />

      {/* Winding plowed road connecting Hub -> Shelter */}
      <path
        d="M0,628 C340,606 540,646 800,618 C1040,592 1220,618 1440,602 L1440,664 C1220,680 1040,654 800,680 C540,708 340,668 0,686 Z"
        fill="url(#roadSurface)"
      />
      {/* Subtle tire tracks + center dashes */}
      <path
        d="M0,656 C340,636 540,676 800,648 C1040,624 1220,648 1440,634"
        fill="none"
        stroke="#EEF5F7"
        strokeWidth="3"
        strokeDasharray="18 22"
        opacity="0.7"
      />

      {/* UNCLIPPED Ground Labels placed cleanly in the open snow below each building */}
      <g transform="translate(184, 540)">
        <rect width="144" height="28" rx="14" fill="#102530" opacity="0.92" />
        <text x="72" y="18" textAnchor="middle" fill="#EDF5F7" fontSize="12" fontWeight="600">
          Central Hub
        </text>
      </g>
      <g transform="translate(1034, 536)">
        <rect width="168" height="28" rx="14" fill="#102530" opacity="0.92" />
        <text x="84" y="18" textAnchor="middle" fill="#AEE8D1" fontSize="12" fontWeight="600">
          Northgate Shelter
        </text>
      </g>

      {/* === ANIMATED VOLUNTEER DELIVERY VAN === */}
      <motion.g
        animate={{ x: vanX, y: vanY + 46 }}
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
      >
        <ellipse cx="76" cy="64" rx="74" ry="9" fill="#5D7B89" opacity="0.45" />
        {/* Warm headlight beam on the snowy road */}
        <motion.polygon
          points="142,34 292,2 292,66 142,50"
          fill="url(#vanBeam)"
          animate={{ opacity: showHeadlights ? 1 : 0 }}
          transition={{ duration: 0.4 }}
        />
        {/* Cargo body */}
        <rect x="6" y="8" width="102" height="48" rx="9" fill="#2F4534" />
        <rect x="6" y="42" width="102" height="6" fill="#4C7352" opacity="0.7" />
        {/* Snow on roof */}
        <path d="M14,8 Q56,0 100,8" stroke="#F4F9FA" strokeWidth="6" strokeLinecap="round" fill="none" />
        {/* Cab */}
        <path d="M100,18 L130,18 L144,36 L144,56 L100,56 Z" fill="#243829" />
        <path d="M108,24 L125,24 L135,37 L108,37 Z" fill="#C4E3EA" />
        {/* Folded blanket emblem on cargo panel */}
        <rect x="30" y="21" width="44" height="7" rx="3" fill="#F9F2E9" />
        <rect x="30" y="30" width="44" height="7" rx="3" fill="#F4A261" />
        <rect x="30" y="39" width="44" height="7" rx="3" fill="#4CD4A0" opacity="0.9" />
        {/* Headlight + taillight */}
        <circle cx="143" cy="43" r="4.5" fill="#FFE6A3" />
        <circle cx="7" cy="44" r="3" fill="#E87D7D" />
        {/* Wheels */}
        <circle cx="38" cy="56" r="13" fill="#13222A" />
        <circle cx="38" cy="56" r="6" fill="#C4D6DC" />
        <circle cx="118" cy="56" r="13" fill="#13222A" />
        <circle cx="118" cy="56" r="6" fill="#C4D6DC" />
      </motion.g>

      {/* Frame 03: Gentle floating duplicate-claim note */}
      <motion.g
        initial={false}
        animate={{ opacity: showDuplicateNote ? 1 : 0, y: showDuplicateNote ? 0 : -14 }}
        transition={{ duration: 0.45 }}
        style={{ pointerEvents: 'none' }}
        transform="translate(520, 224)"
      >
        <rect width="400" height="76" rx="16" fill="#0E212E" stroke="#F5B86E" strokeWidth="1.6" opacity="0.94" />
        <circle cx="34" cy="38" r="7" fill="#F5B86E" />
        <text x="54" y="33" fill="#FFFFFF" fontSize="15.5" fontWeight="600">
          2nd claim paused politely
        </text>
        <text x="54" y="54" fill="#C9D8E0" fontSize="12.5">
          First volunteer already confirmed these 10 blankets
        </text>
      </motion.g>

      {/* Frame 05: Delivered confirmation badge */}
      <motion.g
        initial={false}
        animate={{ opacity: showDeliveredBadge ? 1 : 0, y: showDeliveredBadge ? 0 : 12 }}
        transition={{ duration: 0.45 }}
        style={{ pointerEvents: 'none' }}
        transform="translate(540, 220)"
      >
        <rect width="360" height="76" rx="16" fill="#102C28" stroke="#4CD4A0" strokeWidth="1.6" opacity="0.95" />
        <circle cx="34" cy="38" r="8" fill="#4CD4A0" />
        <text x="54" y="33" fill="#FFFFFF" fontSize="15.5" fontWeight="600">
          10 blankets delivered
        </text>
        <text x="54" y="54" fill="#AEE8D1" fontSize="12.5">
          Hub &amp; shelter counts updated together
        </text>
      </motion.g>

      {/* Falling atmospheric snow across the full panorama */}
      {SCENE_SNOW.map((f, idx) => (
        <motion.circle
          key={idx}
          cx={f.cx}
          cy={f.cy}
          r={f.r}
          fill="#FFFFFF"
          opacity={f.opacity}
          animate={{ y: [0, 560], x: [0, f.drift], opacity: [f.opacity, 0] }}
          transition={{ duration: f.dur, delay: f.delay, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </svg>
  );
}

export function WinterStoryScroll() {
  const [activeFrame, setActiveFrame] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  // Smooth scroll progress drives frame 0 -> 4 inside the full-screen sticky stage
  useEffect(() => {
    const onScroll = () => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return;
      const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
      const nextFrame = Math.min(CHAPTERS.length - 1, Math.floor(progress * CHAPTERS.length));
      setActiveFrame(nextFrame);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const chapter = CHAPTERS[activeFrame];

  return (
    <section
      id="journey"
      ref={trackRef}
      className="relative h-[380vh] w-full bg-[#0B1D29]"
      aria-label="Scroll-driven winter relief story"
    >
      {/* Full-viewport sticky canvas */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Full-bleed panoramic 2D winter scene */}
        <div className="absolute inset-0">
          <RealisticWinterPanorama frame={activeFrame} />
        </div>

        {/* Subtle top gradient for crisp heading readability */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#091822]/85 via-[#091822]/40 to-transparent"
        />

        {/* Subtle bottom gradient for story card legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#091822]/75 via-[#091822]/25 to-transparent"
        />

        {/* Top bar: clean chapter heading (01-05 pills removed so the moon stays clear) */}
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 mx-auto max-w-[1360px] px-5 sm:top-20 lg:px-8">
          <p className="text-[10.5px] font-medium tracking-[0.32em] text-[#AEE8D1] uppercase">
            One winter night · Scroll to follow
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-[34px]">
            Ten blankets, from shelf to{' '}
            <span className="font-serif-accent font-normal italic text-[#7FE2BC]">shelter.</span>
          </h2>
        </div>

        {/* Clean cinematic bottom subtitle (no opaque box covering the road or van) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-7 z-20 mx-auto max-w-3xl px-6 text-center sm:bottom-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={chapter.index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-1.5 drop-shadow-[0_2px_12px_rgba(4,12,18,0.85)]"
            >
              <h3 className="text-lg leading-snug font-semibold text-white sm:text-2xl">
                {chapter.title}
              </h3>
              <p className="mx-auto max-w-2xl text-xs leading-relaxed text-[#E4EFF2]/92 sm:text-[14px]">
                {chapter.body}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
