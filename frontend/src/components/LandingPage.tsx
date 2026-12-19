'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Home,
  Package,
  ShieldCheck,
  Snowflake,
  Truck,
  Warehouse,
  XCircle,
} from 'lucide-react';
import { SnowfallCanvas } from './SnowfallCanvas';
import { SweaterRingShowcase } from './SweaterRingShowcase';
import { WinterStoryScroll } from './WinterStoryScroll';
import { SnowKenBurns } from './ui/snow-effect-hero-section';
import { FrostBlockHero } from './ui/frost-block-hero';
import { SESSION_STORAGE_KEY } from '../lib/api';

const HERO_IMAGES = [
  'https://cdn.21st.dev/assets/mirror/45/45a694b47de5e7d4ff3d8f8ce140c9414b5ac1c3646a102f1421523140113400.jpg',
  'https://cdn.21st.dev/assets/mirror/6a/6a5981522b74b6541aac43732b7644a4669004aefd0990d7241531547cb44a1e.jpg',
  'https://cdn.21st.dev/assets/mirror/36/36e92b290c75b805c0d154e584f0e00ede7d695bb5e7b6dd50b9e983a8675960.jpg',
];

const ROLES = [
  {
    Icon: Warehouse,
    title: 'Collection hubs',
    line: 'Keep clean stock separate from damaged donations, track what is already reserved, and see every change in one place.',
    action: 'Manage hub stock',
    href: '/console?tab=inventory',
  },
  {
    Icon: Home,
    title: 'Night shelters',
    line: 'Publish urgent warmth needs with due dates and priorities so volunteers know exactly where help matters most tonight.',
    action: 'View shelter needs',
    href: '/console?tab=requests',
  },
  {
    Icon: HeartHandshake,
    title: 'Volunteers',
    line: 'Reserve a pickup with confidence, record when you pick it up, and mark it delivered when the shelter receives it.',
    action: 'Explore open pickups',
    href: '/console?tab=explore',
  },
];

export function LandingPage() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.localStorage.getItem(SESSION_STORAGE_KEY)) {
      router.replace('/console');
      return;
    }
  }, [router]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // Hero choreography
      gsap.from('.hero-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      // Gentle spatial depth parallax on the hero illustration
      gsap.to('.hero-parallax', {
        y: -34,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero-section',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      });

      // Scroll-revealed editorial blocks
      gsap.utils.toArray<HTMLElement>('.scroll-rise').forEach((el) => {
        gsap.from(el, {
          y: 32,
          opacity: 0,
          duration: 0.72,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#F9F2E9] text-[#2F4534]">
      {/* Header matching the warm cream + matcha palette */}
      <header className="sticky top-0 z-40 border-b border-[#C9D6C3]/80 bg-[#F9F2E9]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 text-[#2F4534]">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2F4534] text-[#F9F2E9]">
              <Snowflake className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[15px] font-semibold tracking-tight">FrostLink</span>
              <span className="hidden pl-2 text-[11px] text-[#5E755F] sm:inline">
                Winter Relief Coordination
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#5E755F] md:flex">
            <a href="#sweater-collection" className="transition-colors hover:text-[#2F4534]">
              Collection
            </a>
            <a href="#roles" className="transition-colors hover:text-[#2F4534]">
              Who it helps
            </a>
            <a href="#journey" className="transition-colors hover:text-[#2F4534]">
              How it works
            </a>
          </nav>

          <Link
            href="/console"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2F4534] px-4 text-sm font-semibold text-[#F9F2E9] transition-colors hover:bg-[#3E5A44]"
          >
            Open FrostLink
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Full-viewport Ken Burns + 3D Parallax Snow Hero */}
      <section className="hero-section relative">
        <SnowKenBurns
          images={HERO_IMAGES}
          interval={7000}
          fadeDuration={1500}
          zoom={1.18}
          snowCount={400}
          snowSpeed={0.6}
          wind={0}
          parallax
          overlayOpacity={0.42}
        >
          <p className="hero-reveal text-xs font-medium tracking-[0.42em] text-[#E6EFE4]/90 uppercase sm:text-sm">
            Blanket Run · Winter Relief Coordination
          </p>
          <h1 className="hero-reveal mt-4 text-5xl font-semibold tracking-[-0.03em] text-white sm:text-7xl md:text-8xl">
            FrostLink
          </h1>
          <p className="hero-reveal mt-5 max-w-xl text-sm leading-relaxed text-[#E7EFE6]/90 sm:text-base">
            Connecting donation hubs, night shelters, and volunteers—so every blanket reaches
            someone warm tonight, without ever double-promising a single bundle.
          </p>

          <div className="hero-reveal mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/console"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#F9F2E9] px-6 text-sm font-semibold text-[#2F4534] transition-colors hover:bg-white"
            >
              Open relief board
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#sweater-collection"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-white/45 bg-black/15 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15"
            >
              Explore winter essentials
            </a>
          </div>
        </SnowKenBurns>

        {/* Seamless wave transition straight into Section 2's untouched #F9F2E9 canvas */}
        <svg
          viewBox="0 0 1440 56"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 block h-8 w-full text-[#F9F2E9] sm:h-12"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M0,24 C280,62 560,0 840,28 C1120,56 1300,14 1440,26 L1440,56 L0,56 Z"
          />
        </svg>
      </section>

      {/* Section 2: FROSTLINK Rotating Winter Relief Collection Ring */}
      <SweaterRingShowcase />

      {/* Section 3: Interactive Three.js Water Drop -> Snowflake Crystal Animation */}
      <FrostBlockHero
        headline={['From water drop', 'to snowflake.']}
        body="Watch thousands of ice crystals gather into a falling water drop and morph into a snowflake, ring, and crystal. Swipe fast across the frost to part it like fresh powder."
        cta={{ label: 'Open relief board', href: '/console' }}
        accent="#4C7352"
        theme="light"
      />

      {/* Who FrostLink Helps — Classic editorial hairline-ruled showcase matching Sections 1–3 */}
      <section id="roles" className="border-b border-[#C9D6C3] bg-[#F9F2E9] py-20 lg:py-28">
        <div className="mx-auto max-w-[1280px] px-5 lg:px-8">
          <div className="scroll-rise flex flex-col justify-between gap-6 border-b border-[#C9D6C3] pb-10 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-[11px] font-medium tracking-[0.32em] text-[#5E755F] uppercase">
                One platform · Three teams
              </p>
              <h2 className="mt-3 text-3xl leading-[1.1] font-semibold tracking-[-0.025em] text-[#2F4534] sm:text-[42px]">
                Everyone doing winter relief finally sees the{' '}
                <span className="font-serif-accent font-normal italic text-[#4C7352]">
                  same picture.
                </span>
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#5E755F]">
              No more guessing whether a hub still has blankets, calling shelters after dark, or
              driving across town for supplies someone already picked up.
            </p>
          </div>

          {/* Classic hairline-ruled editorial cards echoing Section 2's index & typography */}
          <div className="scroll-rise mt-10 grid grid-cols-1 overflow-hidden rounded-[18px] border border-[#C9D6C3] bg-[#F4F6EE]/60 md:grid-cols-3 md:divide-x md:divide-[#C9D6C3]">
            {ROLES.map(({ Icon, title, line, action, href }, idx) => (
              <Link
                key={title}
                href={href}
                className="group relative flex flex-col justify-between border-b border-[#C9D6C3] p-7 transition-colors duration-300 last:border-b-0 hover:bg-white/80 md:border-b-0 md:p-9"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <span className="font-extralight text-[42px] leading-none tracking-[-0.04em] text-[#2F4534]/35 tabular-nums transition-colors duration-300 group-hover:text-[#2F4534]">
                      0{idx + 1}
                    </span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C9D6C3] bg-[#F9F2E9] text-[#2F4534] transition-all duration-300 group-hover:border-[#2F4534] group-hover:bg-[#2F4534] group-hover:text-[#F9F2E9]">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="mt-8 text-xl font-medium tracking-[-0.02em] text-[#2F4534]">
                    {title}
                  </h3>
                  <p className="mt-3 text-sm leading-[1.65] text-[#5E755F]">{line}</p>
                </div>

                <div className="mt-10 flex items-center justify-between border-t border-[#C9D6C3]/80 pt-5">
                  <span className="border-b border-[#2F4534]/60 pb-0.5 text-[10.5px] font-medium tracking-[0.26em] text-[#2F4534] uppercase transition-colors group-hover:border-[#2F4534]">
                    {action}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[#2F4534] transition-transform duration-300 group-hover:translate-x-1"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Why It Matters — Classic hairline-ruled editorial spread matching Sections 1–4 */}
      <section className="border-b border-[#C9D6C3] bg-[#F3F6EE] py-20 lg:py-28">
        <div className="mx-auto max-w-[1280px] px-5 lg:px-8">
          <div className="scroll-rise flex flex-col justify-between gap-6 border-b border-[#C9D6C3] pb-10 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-[11px] font-medium tracking-[0.32em] text-[#5E755F] uppercase">
                Why FrostLink exists
              </p>
              <h2 className="mt-3 text-3xl leading-[1.1] font-semibold tracking-[-0.025em] text-[#2F4534] sm:text-[42px]">
                On a freezing night, a{' '}
                <span className="font-serif-accent font-normal italic text-[#8C5346]">
                  mistake
                </span>{' '}
                leaves someone in the cold.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#5E755F]">
              When donation drives run on group chats and paper lists, two volunteers can promise
              the very same stack of blankets to different shelters—and nobody realizes until it is
              too late.
            </p>
          </div>

          {/* Unified hairline-ruled comparison (zero nested card-inside-card boxes) */}
          <div className="scroll-rise mt-10 grid grid-cols-1 overflow-hidden rounded-[18px] border border-[#C9D6C3] bg-[#F9F2E9] lg:grid-cols-12">
            {/* Before FrostLink */}
            <div className="flex flex-col justify-between border-b border-[#C9D6C3] bg-[#F7F1EB] p-7 lg:col-span-5 lg:border-r lg:border-b-0 lg:p-9">
              <div>
                <div className="flex items-center gap-2 text-[10.5px] font-medium tracking-[0.28em] text-[#8C5346] uppercase">
                  <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                  Before FrostLink
                </div>
                <ul className="mt-6 divide-y divide-[#DFD5CA] text-sm leading-[1.6] text-[#5A4640]">
                  <li className="py-4 first:pt-0">
                    Volunteers drive across town only to hear another person just took the blankets.
                  </li>
                  <li className="py-4">
                    Shelters count on supplies that were never actually confirmed.
                  </li>
                  <li className="py-4 last:pb-0">
                    Torn or wet items get mixed into the usable count by mistake.
                  </li>
                </ul>
              </div>
              <div className="mt-8 border-t border-[#DFD5CA] pt-4 font-serif-accent text-lg italic text-[#8C5346]/85">
                Paper lists cannot keep up when temperatures drop.
              </div>
            </div>

            {/* With FrostLink — clean 2x2 hairline-divided grid */}
            <div className="flex flex-col bg-white/75 lg:col-span-7">
              <div className="flex items-center gap-2 border-b border-[#C9D6C3] px-7 py-5 text-[10.5px] font-medium tracking-[0.28em] text-[#2F4534] uppercase lg:px-9">
                <CheckCircle2 className="h-4 w-4 text-[#4C7352]" strokeWidth={1.6} aria-hidden="true" />
                With FrostLink
              </div>
              <div className="grid flex-1 grid-cols-1 divide-y divide-[#C9D6C3] sm:grid-cols-2 sm:divide-y-0">
                {[
                  {
                    Icon: Package,
                    title: 'Only real, usable stock',
                    desc: 'Damaged items are clearly set aside so volunteers only reserve clean, warm gear.',
                    cls: 'sm:border-b sm:border-r border-[#C9D6C3]',
                  },
                  {
                    Icon: ShieldCheck,
                    title: 'Confirmed handoffs',
                    desc: 'When a pickup is approved, it is held exclusively for that volunteer until delivery or cancellation.',
                    cls: 'sm:border-b border-[#C9D6C3]',
                  },
                  {
                    Icon: Truck,
                    title: 'Simple delivery updates',
                    desc: 'Follow every bundle clearly from Reserved to Picked up to Delivered—or report an issue along the way.',
                    cls: 'sm:border-r border-[#C9D6C3]',
                  },
                  {
                    Icon: HeartHandshake,
                    title: 'Fair when cancelled',
                    desc: 'If plans change before pickup, the blankets immediately go back for the next volunteer.',
                    cls: '',
                  },
                ].map(({ Icon, title, desc, cls }) => (
                  <div
                    key={title}
                    className={`p-7 transition-colors duration-300 hover:bg-[#F4F6EE]/70 lg:p-8 ${cls}`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C9D6C3] bg-[#F9F2E9] text-[#2F4534]">
                      <Icon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-[16px] font-medium tracking-[-0.015em] text-[#2F4534]">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-[1.6] text-[#5E755F]">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-driven 5-frame 2D Winter Relief Story */}
      <WinterStoryScroll />

      {/* Closing Promise Band — Warm cream & matcha editorial finish matching the whole page */}
      <section
        id="promise"
        className="relative overflow-hidden border-t border-[#C9D6C3] bg-[linear-gradient(180deg,#F9F2E9_0%,#EDF2E8_100%)] py-24 text-[#2F4534] lg:py-28"
      >
        <SnowfallCanvas />
        <div className="relative z-10 mx-auto max-w-[920px] px-5 text-center lg:px-8">
          <p className="scroll-rise text-[11px] font-medium tracking-[0.32em] text-[#5E755F] uppercase">
            Built for the rush hour
          </p>
          <h2 className="scroll-rise mt-4 text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-[#2F4534] sm:text-[44px]">
            Fifty volunteers tap “Reserve” on ten blankets.{' '}
            <span className="font-serif-accent font-normal italic text-[#4C7352]">
              Exactly ten get confirmed.
            </span>
          </h2>
          <p className="scroll-rise mx-auto mt-4 max-w-[56ch] text-sm leading-[1.65] text-[#5E755F] sm:text-[15px]">
            The other forty get a clear, polite message that stock just ran out—so no one drives out
            into the cold for blankets that aren&apos;t there. Try it yourself right inside FrostLink.
          </p>

          <div className="scroll-rise mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/console?tab=concurrency"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#2F4534] px-6 text-sm font-semibold text-[#F9F2E9] transition-colors hover:bg-[#3E5A44]"
            >
              Try the live rush test
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/console"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#BCCBB5] bg-white/80 px-6 text-sm font-semibold text-[#2F4534] transition-colors hover:bg-white"
            >
              Open relief board
            </Link>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-[#C9D6C3] bg-[#F9F2E9] py-8">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-4 px-5 text-xs text-[#5E755F] sm:flex-row sm:items-center lg:px-8">
          <div className="flex items-center gap-2">
            <Snowflake className="h-4 w-4 text-[#2F4534]" aria-hidden="true" />
            <span className="font-semibold text-[#2F4534]">FrostLink</span>
            <span>· Demo hubs and shelters are sample data created for Blanket Run.</span>
          </div>
          <Link
            href="/console"
            className="border-b border-[#2F4534]/50 pb-0.5 text-[10.5px] font-medium tracking-[0.22em] text-[#2F4534] uppercase transition-colors hover:border-[#2F4534]"
          >
            Open relief board →
          </Link>
        </div>
      </footer>
    </div>
  );
}
