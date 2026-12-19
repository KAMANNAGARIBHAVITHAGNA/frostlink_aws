# FrostLink — Third-Party Credits, Licences & AI Tools

Prepared for WeMakeDevs × AWS Builder Center Winter Hacks (17–20 Dec 2026) submission compliance.

## Open-Source Frameworks & Libraries

### Frontend (`frontend/`)
- **Next.js 15** (MIT) — App Router framework
- **React 19** (MIT) — UI library
- **TypeScript** (Apache-2.0) — Static typing (`strict` mode)
- **Tailwind CSS v4** (MIT) — Utility styling
- **Framer Motion** (MIT) — Stage-specific motion & scroll choreography
- **Three.js** (MIT) — Interactive frost crystal figure in landing Section 3
- **GSAP** (Standard "no charge" license) — Animation utilities
- **Lucide React** (ISC) — UI icons
- **Bun** (MIT) — Package manager & script runner

### Backend (`backend/`)
- **Django** (BSD-3-Clause) — REST API framework, ORM, migrations & test runner
- **django-cors-headers** (MIT) — CORS middleware
- **boto3** (Apache-2.0) — AWS SDK for Python (DynamoDB adapter)

### Asset Preparation Pipeline (Local, Dev-Only)
- **Real-ESRGAN (`realesrgan-x4plus`)** (BSD-3-Clause) — 4× local image upscaling for the winter relief sprite sheet
- **rembg (`u2net`)** (MIT) — Local background removal for transparent sprite cutouts
- **Pillow / NumPy** (HPND / BSD) — WebP conversion and supersampling

## Fonts
- **Inter**, **Hanken Grotesk**, **JetBrains Mono** — Loaded via Google Fonts (SIL Open Font License 1.1)

## Visual & Design References
- Snow Ken Burns hero component pattern adapted for FrostLink's humanitarian winter-relief copy
- Rotating product-ring layout geometry adapted for FrostLink's 6 winter-relief essentials showcase
- All relief inventory counts, hubs, shelters, and demo personas are **fictional demo data** (clearly labelled `(Demo)` in the UI).

## AI Coding Tools Used
- **Google Antigravity** (Gemini model) — Repository scaffolding, Next.js + Django migration, RBAC/rate-limit implementation, test authoring, SAM template hardening, and documentation
- **image-generator** (built-in image generation subagent) — Generating original winter-relief essential sprite assets subsequently upscaled and background-removed locally
