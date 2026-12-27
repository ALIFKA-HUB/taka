---
version: alpha
name: Taka Landing Page Design System
description: Emerald editorial landing page design system for Taka (UMKM kuliner & TEFA HPP intelligence), adapting the measured luminous emerald-lime landing taste to Taka's existing Tailwind v4 tokens, circular dark-mode reveal, and interactive 3D mascot.
colors:
  primary: "#08a35b"
  primary-hover: "#079352"
  primary-deep: "#05663a"
  primary-gradient-mid: "#19c46e"
  primary-gradient-end: "#7bd93a"
  lime: "#c9f25b"
  lime-hover: "#d6f778"
  mint-soft: "#e5f7ec"
  mint-bar: "#b9e8cc"
  pine-deep: "#04291a"
  background: "#ffffff"
  muted: "#f4f6f3"
  surface-subtle: "#fafbfa"
  foreground: "#08140f"
  muted-foreground: "#47564f"
  ink-faint: "#7f8d86"
  border: "rgba(8, 20, 15, 0.08)"
  bar-neutral: "#e8ece9"
  danger: "#ef4444"
  danger-soft: "#fdeceb"
  amber: "#b06d0a"
  amber-soft: "#fdf3e2"
typography:
  sans:
    fontFamily: Plus Jakarta Sans
  mono:
    fontFamily: IBM Plex Mono
  hero-display:
    fontFamily: Plus Jakarta Sans
    fontSize: 72px
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: -0.045em
  section-heading:
    fontFamily: Plus Jakarta Sans
    fontSize: 54px
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: -0.04em
  closing-heading:
    fontFamily: Plus Jakarta Sans
    fontSize: 58px
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: -0.045em
  quote-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: -0.015em
  card-heading:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.02em
  accordion-prompt:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: -0.01em
  body-lead:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
  cta-label:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1
  pill-label:
    fontFamily: Plus Jakarta Sans
    fontSize: 12.5px
    fontWeight: 600
    lineHeight: 1.38
  mono-ledger:
    fontFamily: IBM Plex Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0.02em
  mono-tick:
    fontFamily: IBM Plex Mono
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
rounded:
  bar: 6px
  chip: 8px
  icon-tile: 12px
  stage: 16px
  accordion: 20px
  card: 22px
  shell: 26px
  banner: 28px
  pill: 9999px
spacing:
  container-max: 1200px
  hero-copy-max: 680px
  header-height: 76px
  control-height: 48px
  card-padding: 24px
  grid-gap: 20px
  section-y: 112px
  dot-grid-step: 24px
motion:
  control-hover:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
  header-frost:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
  card-reveal:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  word-reveal:
    duration: 550ms
    delay: 40ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  hero-shell-settle:
    duration: 700ms
    delay: 120ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  theme-circle-reveal:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  connector-flow:
    duration: 2600ms
    delay: 0ms
    timingFunction: linear
---

## Overview

This document governs the public landing page of **Taka**, a culinary cost-of-goods (HPP), cooking yield-loss, and price-shock intelligence platform for Indonesian culinary SMEs and vocational teaching factories (UMKM kuliner and TEFA SMK). It adapts the luminous emerald-and-lime editorial landing architecture to Taka's live product capabilities, zero-friction one-click demo launchers, interactive Three.js 3D mascot, and existing circular dark-mode transition without introducing fictional SaaS pricing, fabricated testimonials, or third-party logos.

## Colors

Light mode opens on pure paper `background` alternating with quiet stone `muted` bands so dense financial figures and live simulator controls stay airy and readable on projectors and mobile screens. Deep forest-black `foreground` carries headings and primary numbers instead of pure black, `muted-foreground` carries narrative copy, and `ink-faint` carries timestamps, axis ticks, and metadata.

Interactive energy centers on `primary` emerald paired with high-voltage `lime` accents. Hero display phrases apply a directional gradient sweeping from `primary` through `primary-gradient-mid` into `primary-gradient-end`. Soft `mint-soft` fills status chips, trend pills, and secondary button icon bubbles, while `pine-deep` anchors dark hardware readouts and spotlight frames.

Semantic alerts stay strictly scoped: `danger` marks scattered pain-point icon tiles and critical margin loss states, `amber` marks margin warning thresholds, and `primary` marks healthy catalog targets.

## Themes

Light mode is the default presentation on initial landing visits. Toggling the header theme button switches the landing page into Dark Mode via Taka's native circular View Transition reveal so the landing page aligns seamlessly with the dark dashboard workspace.

| Token | Light | Dark |
| --- | --- | --- |
| `background` | `#ffffff` | `#0a0e0b` |
| `muted` | `#f4f6f3` | `#111712` |
| `surface-subtle` | `#fafbfa` | `#172019` |
| `foreground` | `#08140f` | `#e7eee9` |
| `muted-foreground` | `#47564f` | `#9ba69f` |
| `ink-faint` | `#7f8d86` | `#8d9891` |
| `border` | `rgba(8, 20, 15, 0.08)` | `rgba(231, 238, 233, 0.12)` |
| `primary` | `#08a35b` | `#19c46e` |
| `mint-soft` | `#e5f7ec` | `#153323` |
| `bar-neutral` | `#e8ece9` | `#243029` |
| `danger` | `#ef4444` | `#f39191` |
| `danger-soft` | `#fdeceb` | `rgba(243, 145, 145, 0.14)` |
| `amber` | `#b06d0a` | `#f0b45a` |
| `amber-soft` | `#fdf3e2` | `rgba(240, 180, 90, 0.14)` |

Dark emerald spotlight bands (`primary` to `primary-deep`) and `pine-deep` device stages remain dark-surfaced across both theme modes to preserve visual anchor contrast.

## Typography

Two Google Fonts establish editorial authority and numerical precision: `Plus Jakarta Sans` handles all display, UI, and prose copy, while `IBM Plex Mono` handles ledger rows, currency deltas, chart axis labels, and technical verification badges. All KPI figures and Rupiah readouts enforce tabular numerals (`tabular-nums lining-nums`) to eliminate horizontal jitter while dragging live simulation sliders.

Display headlines (`hero-display`, `section-heading`, and `closing-heading`) step down proportionally on narrow viewports while preserving tight negative letter-spacing and ExtraBold weight. Section intros pair centered headings with constrained `body-lead` copy so lines remain comfortable to scan.

## Layout

All sections center inside `container-max` with generous vertical rhythm (`section-y` on desktop, stepped tighter on mobile) and alternate between `background` and `muted` surfaces to signal narrative shifts without heavy horizontal rules. The landing page adapts the reference rhythm into eight Taka-authentic bands:

1. **Sticky Top Header & Luminous Dot-Grid Hero:** Fixed transparent header (`header-height`) with Taka brand mark on the left, four anchor links in the center (`Tantangan`, `Agen & Fitur`, `Simulasi Live`, `FAQ`), and the circular theme switch, `Masuk`, and one-click `Coba Demo` pill on the right. Below it, a centered announcement pill, two-line ExtraBold headline with emerald-to-lime accent words, concise culinary margin subheadline, dual CTA pills (`Coba Demo Owner` and `Mode Dapur Staff`), and a trust capability line (`Go + Neon PostgreSQL · Aritmetika Desimal · RBAC Dapur`). Directly beneath, a floating elevated Taka product preview shell ringed by dual blurred emerald and lime ambient orbs, anchored beside the live interactive 3D Taka mascot (`TakaMascot3D`).
2. **Operational Pain-Point Scatter (`muted` band):** Centered problem headline (`"Hitung HPP masih tebak-tebakan di spreadsheet"`) above a cluster of tilted white friction pills carrying `danger` rounded-square icon chips illustrating real kitchen leakage (hidden cooking shrinkage, sudden chili spikes, exposed HPP spreadsheets, missing supplier price logs, uncalculated BEP).
3. **Four Core Capabilities Bento Grid (`background` band):** Two-by-two grid of `card` modules (`Yield-Loss AP -> EP`, `Simulator Price-Shock`, `Taka Copilot AI`, `Mode Dapur Staff 0% HPP`), each pairing an upper inset dot-grid `stage` showing a live visual artifact (ingredient cost scan card, animated ledger matcher, Copilot prompt chip, kitchen batch scaler) with a `mint-soft` badge, bold `card-heading`, and two-line explanation.
4. **Live Interactive Mini Simulator & Policy Preview (`background` band):** Split two-column interactive workbench reusing Taka's live `MiniShockPreview` sliders (`Dada Ayam Fillet` and `Cabai Rawit Merah`) beside instant HPP, net margin, `Opsi A (Ceiling Rp500)`, and Copilot reaction verdicts so judges experience the product before signing in.
5. **Luminous Emerald Spotlight Band (`primary` to `primary-deep` gradient with white dot-grid):** Full-bleed emerald showcase band highlighting the four-step Taka workflow (`Input AP -> EP` to `Eksekusi Tim Owner & Staff`) with a dark `pine-deep` telemetry readout summarizing real-time margin protection.
6. **Architecture & Security Stack Hub (`background` band):** Clean hub connecting Taka's four core modules into the Go + PostgreSQL Neon security engine with flowing dashed SVG connectors and verification badges (`Cookie HttpOnly`, `CSRF Origin Guard`, `RBAC Owner & Staff`, `Row Lock FOR UPDATE`, `Setup < 5 Menit`).
7. **Searchable Expandable FAQ (`muted` band):** Centered pill filter input above interactive `accordion` cards answering real judge and UMKM questions (cooking yield math, staff HPP isolation, Gemini vs local analytics fallback, ACID price ledger, local setup).
8. **Closing Emerald Dot-Grid Banner & Clean Footer (`background` band):** Rounded `banner` emerald gradient CTA with `lime` primary action button, translucent secondary button, and a `pine-deep` mobile notification preview showing a live supplier price-shock alert, followed by a crisp four-column directory footer linking only to real routes and GitHub documentation.

## Elevation & Depth

Surfaces separate primarily through crisp inset hairline rings (`border`) paired with broad, low-opacity forest-tinted shadows rather than heavy gray outlines. Interactive primary emerald pills carry a subtle downward emerald glow and a faint top inner highlight to create a tactile raised finish.

Two signature surface textures establish depth without photographic clutter: a subtle dark-tinted dot-grid pattern spaced at `dot-grid-step` over the hero and bento preview stages, and a soft white dot-grid pattern layered over `primary`-to-`primary-deep` emerald spotlight cards and the closing banner. Ambient hero orbs sit behind the floating product window using wide radial blurs so light spills gently around the shell edges.

## Shapes

Corner radius scales consistently with container prominence: small chart bars use `bar`, ledger chips use `chip`, squircle feature icon tiles use `icon-tile`, inset bento preview stages use `stage`, accordion rows use `accordion`, feature bento cards use `card`, the floating hero app window uses `shell`, and the closing spotlight CTA uses `banner`. All buttons, eyebrow tags, trend badges, announcement bars, and segmented toggles use full `pill` corners.

## Motion

Motion pairs crisp micro-interactions with smooth editorial scroll choreography while strictly animating compositor properties (`transform` and `opacity`) and honoring `prefers-reduced-motion: reduce`:

- **Hero Word-by-Word Masked Reveal (`word-reveal`):** Headline words slide upward out of an overflow-hidden line mask with tight per-word stagger on mount, followed sequentially by subheadline copy and CTA pills.
- **Hero App Window Perspective Settle (`hero-shell-settle`):** The floating dashboard preview starts slightly tilted backward inside a deep perspective container and settles smoothly into flat resting alignment on entrance.
- **Pill CTA Rotating Arrow Bubble (`control-hover`):** Primary and secondary pill CTAs house a circular icon bubble whose diagonal upward-right arrow rotates smoothly to a horizontal right arrow on hover, accompanied by a gentle press scale on active tap.
- **Sticky Frosted Header (`header-frost`):** Scrolling past the hero threshold smoothly transitions the fixed navigation bar from transparent to frosted translucent surface with a subtle bottom shadow and backdrop blur.
- **Pain-Point Pill Un-Tilt & Scroll Reveal (`card-reveal`):** Tilted friction pills stagger into view on scroll (`viewport once`) and level smoothly with a subtle upward lift on hover.
- **Micro-Stage Ambient Loops (`connector-flow`):** Bento preview cards feature a continuous dashed stroke flow along SVG ledger connectors and a subtle translucent emerald scan sheen sweeping across the BOM cost card.
- **Accordion Expansion (`control-hover`):** Clicking an FAQ item rotates its emerald circular plus badge into a close mark and reveals the answer alongside a vertical `lime` bar.
- **Taka Signature Continuities (`theme-circle-reveal` + 3D Mascot):** The header theme toggle triggers Taka's circular View Transition `clip-path` sweep across the full viewport, while the hero `TakaMascot3D` runs damped spring physics for pointer look-at, leaf-scale pendulum sway, natural blinking, drag-to-orbit, and click-to-hop, pausing automatically via `IntersectionObserver` when scrolled off-screen.

When `prefers-reduced-motion: reduce` is enabled, all scroll reveals, word masks, perspective tilts, hover transforms, dashed flows, and circular theme sweeps collapse immediately to crisp resting states.

## Components

Every interactive control must render an unambiguous keyboard focus halo (`primary` outline offset on light grounds, `lime` outline offset on dark emerald grounds).

- **Primary Emerald Pill CTA:** `control-height`, `pill` radius, `primary` fill with white `cta-label` text, emerald drop glow, and an embedded circular translucent arrow badge that rotates on hover.
- **Secondary Surface Pill CTA:** `control-height`, `pill` radius, `background` fill with inset `border` ring, `foreground` text, and a `mint-soft` circular arrow badge with `primary` icon ink.
- **Lime Spotlight Pill CTA:** Used exclusively on `primary` emerald and `pine-deep` backgrounds; `lime` fill with `foreground` text and a dark `foreground` circular arrow badge holding a `lime` icon.
- **Eyebrow & Announcement Pills:** Floating `background` pill with inset `border` hairline and soft shadow, pairing either a `primary` `"Baru"` tag or a small colored indicator dot (`primary` for feature sections, `danger` for pain-point sections).
- **Tilted Friction Pills:** White `pill` capsules tilted at alternating gentle angles, each anchored by a `danger` `icon-tile` square chip and a crisp drop shadow.
- **Bento Capability Cards:** White `card` container wrapping a top dot-grid `stage` preview, a `mint-soft` category pill, a `card-heading` title, and concise body copy.
- **Expandable FAQ Row:** White `accordion` container that shifts to an emerald inset outline when open, displays a rotating circular `primary` toggle icon, and highlights the expanded answer with a vertical `lime` left accent bar.
- **Hero 3D Mascot Trigger (`TakaMascot3D`):** Frameless transparent Three.js figurine integrated cleanly into the hero composition without a white square border, supporting pointer tracking, drag rotation, click-to-hop, and graceful 2D fallback when WebGL is unavailable.

## Do's and Don'ts

- **Do** preserve Taka's real Indonesian UMKM and TEFA culinary domain across every headline, preview card, simulator widget, and FAQ answer.
- **Do** keep one-click demo access (`Coba Demo Owner` and `Mode Dapur Staff`) prominent above the fold and in the closing banner so judges reach live functionality with zero friction.
- **Do** keep at most one active WebGL canvas on the landing page (`TakaMascot3D` in the hero) and pause its render loop when scrolled out of view.
- **Do** maintain full Light Mode and Dark Mode parity with Taka's circular View Transition reveal.
- **Don't** include fictional SaaS pricing tiers, fabricated customer testimonials, or invented enterprise brand logos.
- **Don't** use pure black ink (`#000000`), sharp button corners, em-dashes in UI copy, or layout-thrashing animations on scroll events.
- **Don't** copy the reference brand name, copy, logos, or portraits into Taka's landing page.
