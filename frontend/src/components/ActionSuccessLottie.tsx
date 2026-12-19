'use client';

import { motion } from 'framer-motion';

export type ReliefStage =
  | 'reserved'
  | 'pickup'
  | 'delivered'
  | 'stock'
  | 'cancelled'
  | 'rush';

/**
 * Scenario-specific 2D vector animations tailored to each winter-relief stage:
 * - reserved:  folded blankets neatly stacking & tying with a ribbon
 * - pickup:    matcha delivery van rolling forward with warm headlight
 * - delivered: cozy lit shelter with a rising warm heart
 * - stock:     fresh winter bundle settling onto the hub shelf
 * - cancelled: soft return arc releasing stock back to the pool
 * - rush:      protective shield pulse for passing concurrency invariants
 */
export function ActionSuccessLottie({
  stage = 'reserved',
  size = 48,
}: {
  stage?: ReliefStage;
  size?: number;
}) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E9F1E5]"
      aria-hidden="true"
    >
      {stage === 'reserved' && (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Bottom blanket */}
          <motion.rect
            x="14"
            y="38"
            width="36"
            height="9"
            rx="4"
            fill="#2F4534"
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Middle blanket */}
          <motion.rect
            x="16"
            y="29"
            width="32"
            height="9"
            rx="4"
            fill="#6A9370"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.38, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Top folded blanket */}
          <motion.rect
            x="19"
            y="20"
            width="26"
            height="9"
            rx="4"
            fill="#F9F2E9"
            stroke="#C9D6C3"
            strokeWidth="1.5"
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Twine tie wrapping down */}
          <motion.line
            x1="32"
            y1="19"
            x2="32"
            y2="47"
            stroke="#D99452"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.32, delay: 0.36 }}
          />
          {/* Cute ribbon bow */}
          <motion.circle
            cx="32"
            cy="19"
            r="3"
            fill="#D99452"
            initial={{ scale: 0 }}
            animate={{ scale: [0, 1.35, 1] }}
            transition={{ duration: 0.32, delay: 0.45 }}
          />
        </svg>
      )}

      {stage === 'pickup' && (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Snowy road line */}
          <line x1="8" y1="45" x2="56" y2="45" stroke="#9DB59B" strokeWidth="2" strokeLinecap="round" />
          {/* Speed wind lines */}
          <motion.line
            x1="10"
            y1="30"
            x2="18"
            y2="30"
            stroke="#6A9370"
            strokeWidth="2"
            strokeLinecap="round"
            animate={{ opacity: [0, 1, 0], x: [-2, -6] }}
            transition={{ duration: 0.7, repeat: Infinity }}
          />
          {/* Rolling matcha delivery van */}
          <motion.g
            initial={{ x: -16, opacity: 0 }}
            animate={{ x: [0, 2, 0], opacity: 1 }}
            transition={{
              x: { duration: 0.9, repeat: Infinity, ease: 'easeInOut' },
              opacity: { duration: 0.3 },
            }}
          >
            {/* Headlight cone */}
            <polygon points="48,32 58,28 58,40 48,38" fill="#F6C87D" opacity="0.55" />
            {/* Cargo body */}
            <rect x="16" y="23" width="24" height="17" rx="3" fill="#2F4534" />
            {/* Blanket stripes on side */}
            <rect x="20" y="27" width="12" height="3" rx="1.5" fill="#F9F2E9" />
            <rect x="20" y="31.5" width="12" height="3" rx="1.5" fill="#D99452" />
            {/* Cab */}
            <path d="M38,27 L45,27 L49,33 L49,40 L38,40 Z" fill="#4C7352" />
            <circle cx="24" cy="41" r="4" fill="#1D2E20" />
            <circle cx="42" cy="41" r="4" fill="#1D2E20" />
          </motion.g>
        </svg>
      )}

      {stage === 'delivered' && (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Rising warm amber heart above roof */}
          <motion.path
            d="M32 24 C32 24 23 18 23 13 C23 10 25.5 8 28 8 C29.8 8 31.2 9 32 10.2 C32.8 9 34.2 8 36 8 C38.5 8 41 10 41 13 C41 18 32 24 32 24 Z"
            fill="#D98245"
            initial={{ y: 12, scale: 0.4, opacity: 0 }}
            animate={{ y: [6, -2, 0], scale: [0.6, 1.15, 1], opacity: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Cozy shelter walls */}
          <rect x="18" y="33" width="28" height="19" rx="2" fill="#2F4534" />
          {/* Snow-covered roof */}
          <polygon points="32,20 13,34 51,34" fill="#4C7352" />
          <path d="M13,34 L32,20 L51,34" stroke="#F9F2E9" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          {/* Warm glowing doorway */}
          <motion.rect
            x="27"
            y="39"
            width="10"
            height="13"
            rx="1.5"
            fill="#F9C97E"
            initial={{ opacity: 0.3 }}
            animate={{ opacity: [0.5, 1, 0.85] }}
            transition={{ duration: 0.8 }}
          />
        </svg>
      )}

      {stage === 'stock' && (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Hub shelf base */}
          <rect x="14" y="45" width="36" height="4" rx="2" fill="#2F4534" />
          {/* Parcel dropping cleanly onto shelf */}
          <motion.g
            initial={{ y: -22, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 16 }}
          >
            <rect x="19" y="21" width="26" height="22" rx="4" fill="#4C7352" />
            <rect x="29" y="21" width="6" height="22" fill="#F9F2E9" opacity="0.85" />
            <rect x="19" y="29" width="26" height="4" fill="#D99452" opacity="0.9" />
          </motion.g>
        </svg>
      )}

      {stage === 'cancelled' && (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Return arc releasing blanket back into the pool */}
          <motion.path
            d="M44 26 A14 14 0 1 0 42 40"
            fill="none"
            stroke="#6A9370"
            strokeWidth="3.2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          />
          <motion.path
            d="M39 20 L45 27 L36 28"
            fill="none"
            stroke="#2F4534"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          />
          <rect x="25" y="29" width="14" height="6" rx="3" fill="#D99452" />
        </svg>
      )}

      {stage === 'rush' && (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Protective expanding pulse ring */}
          <motion.circle
            cx="32"
            cy="32"
            r="22"
            fill="none"
            stroke="#4C7352"
            strokeWidth="2"
            initial={{ scale: 0.65, opacity: 0.9 }}
            animate={{ scale: 1.25, opacity: 0 }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut' }}
            style={{ transformOrigin: '32px 32px' }}
          />
          {/* Solid shield guarding the 10 blankets */}
          <motion.path
            d="M32 13 L47 19 V31 C47 41 40 48 32 52 C24 48 17 41 17 31 V19 Z"
            fill="#2F4534"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            style={{ transformOrigin: '32px 32px' }}
          />
          <text
            x="32"
            y="36.5"
            textAnchor="middle"
            fill="#F9F2E9"
            fontSize="13"
            fontWeight="600"
            fontFamily="var(--font-mono)"
          >
            10
          </text>
        </svg>
      )}
    </div>
  );
}
