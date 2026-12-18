# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file. If not, strictly follow the rules below.

---

**Project:** Srikrishna Portfolio
**Category:** Portfolio / Personal — Electronics & Communication Engineering
**Token files:** `tokens.json` (W3C DTCG), `tokens.css` (CSS variables)
**Design Dials:** Variance 6/10 (Balanced) | Motion 9/10 (Complex) | Density 3/10 (Spacious)

**Verified database matches used:**
- Style: `minimalism-and-swiss-style` (styles.csv, active, dark mode supported)
- Color: `Developer Tool / IDE` dark palette (colors.csv) — accent desaturated from `#22C55E` to `#8FB2AC` per the "no hard color" constraint
- Typography: `Developer Mono` (typography.csv) — JetBrains Mono + IBM Plex Sans
- Motion: `Stagger List` (Complex, expo.out), `Scroll Reveal` (Subtle + Standard) (motion.csv)

**One non-negotiable from the user:** the **dotted particle construct** is the hero centrepiece. Everything else in the electronics theme orbits around it. No Jarvis-style circular HUD.

---

## Global Rules

### Color Palette (dark, low-chroma)

| Role | Hex | CSS Variable | Checked contrast on background |
|------|-----|--------------|-------------------------------|
| Background | `#05070A` | `--color-background` | — |
| Card | `#0D1218` | `--color-card` | — |
| Card raised | `#141B23` | `--color-card-raised` | — |
| Foreground | `#E6EAF0` | `--color-foreground` | 16.7:1 |
| Muted foreground | `#9AA7B6` | `--color-muted-foreground` | 8.24:1 |
| Border | `#24303C` | `--color-border` | structural |
| Primary | `#1C2530` | `--color-primary` | — |
| Accent | `#8FB2AC` | `--color-accent` | 8.77:1 |
| On accent | `#05070A` | `--color-on-accent` | 8.77:1 |
| Particle (decorative) | `#6E7F8F` | `--color-particle` | decorative only |
| Trace | `rgba(143,178,172,0.14)` | `--color-trace` | decorative only |
| Pulse | `rgba(143,178,172,0.55)` | `--color-pulse` | decorative only |
| Destructive | `#B96A6A` | `--color-destructive` | desaturated |

**Color rules:** No pure black, no pure white, no neon, no saturated green/cyan/blue, no glow blooms. Accent appears on focus rings, signal pulses, and short labels only — never as large filled areas.

### Typography

- **Heading / labels:** JetBrains Mono — technical, precise, code-adjacent
- **Body:** IBM Plex Sans — readable at length
- **Import:** `@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');`
- **Scale:** body ≥16px, line-height 1.5, display 48px, H1 32px, H2 24px, labels 12px uppercase + tracking
- **Measure:** max ~70ch for paragraphs

### Spacing (density 3 — spacious)

`--space-xs` 4px · `--space-sm` 8px · `--space-md` 24px · `--space-lg` 32px · `--space-xl` 48px · `--space-2xl` 64px · `--space-3xl` 96px

---

## The Hero Centrepiece: Dotted Particle Construct

This is the main visual. Build it as a single `<canvas>` behind the hero text.

- **Structure:** a loose 3D-ish lattice of small dots (solder pads) joined by faint straight lines (PCB traces). Think engineering blueprint / construction scaffold, **not** a target, radar, or circular HUD.
- **Density:** ~60–90 nodes desktop, ~30–40 mobile. Lines only between nearby nodes so it reads as a construct, not a mesh wall.
- **Motion:** very slow drift; nodes ease back toward their anchors so the structure never collapses. A muted signal pulse travels along one trace at a time on a long, irregular interval.
- **Color:** particles `--color-particle`, lines `--color-trace`, pulse `--color-pulse`, all at low opacity. No glow, no blur filter, no additive blending.
- **Interaction:** pointer proximity nudges nearby nodes and brightens the nearest trace slightly. Clicking a node opens a small label chip (e.g. `ESP32`, `IoT`, `PCB`) tied to the resume content.
- **Layering:** hero copy sits above on a soft gradient scrim from `--color-background`; no hard-edged panel over the lattice.
- **Fallback:** `prefers-reduced-motion: reduce` → render one static frame. Canvas is decorative: `aria-hidden="true"` plus a real text alternative in the hero copy.

**Electronics theme orbits this:** section dividers echo the trace lines, project cards use pad-and-trace corner marks, timelines use nodes-on-a-line, and the accent marks "signal" states only.

---

## Component Specs

### Buttons

```css
.btn-primary {
  background: var(--color-accent);
  color: var(--color-on-accent);
  padding: 12px 24px;
  border-radius: 4px;
  font: 600 14px/1.4 var(--font-label);
  transition: background var(--dur-base) var(--ease-out), transform var(--dur-base) var(--ease-out);
  cursor: pointer;
  min-height: 44px;
}
.btn-primary:hover { background: #A6C4BF; transform: translateY(-1px); }
.btn-secondary {
  background: transparent;
  color: var(--color-foreground);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 12px 24px;
  min-height: 44px;
  cursor: pointer;
  transition: border-color var(--dur-base) var(--ease-out);
}
.btn-secondary:hover { border-color: var(--color-accent); }
```

### Cards (project / event nodes)

```css
.card {
  background: var(--color-card);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: var(--space-md);
  transition: border-color var(--dur-base) var(--ease-out), background var(--dur-base) var(--ease-out);
  cursor: pointer;
}
.card:hover { border-color: var(--color-accent); background: var(--color-card-raised); }
```

### Focus

```css
:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 3px;
}
```
Never remove focus rings. Sticky nav must not obscure a focused element.

---

## Motion Plan (complex, but performance-safe)

Implement the verified GSAP presets with **vanilla IntersectionObserver + CSS/WAAPI** so Lighthouse isn't penalised by a blocking animation library.

1. **Hero headline** — `Stagger List` translated: short headline only (<8 words), chars fade in with `y: 20`, 600ms, `expo.out`-equivalent `cubic-bezier(0.16,1,0.3,1)`, stagger 15ms. Plain-text fallback if JS fails.
2. **Section reveals** — `Scroll Reveal (Standard)`: children `opacity 0 → 1`, `y: 24`, 500ms, stagger 80ms, `start: top 85%`. Scope to the section; max ~8 children. `toggleActions: play none none none` so it doesn't replay on scroll-up.
3. **Particle drift** — single rAF loop, DPR capped at 2, particle count scaled by viewport width, pause when tab hidden.
4. **Signal pulses** — CSS animation on trace stroke opacity, 6–10s interval, staggered; disabled under reduced motion.
5. **Page transitions** — skip GSAP Flip. Multi-page static site: no shared-element route animation. Keep navigation instant.

**Reduced motion:** all of the above collapse to the final readable state immediately. No auto-rotating content; any interactive card that cycles must have a pause control and stop on focus.

---

## Page Pattern

Hero (headline + particle construct) → objective/about → featured projects → experience/events → certification → contact CTA → footer. Same order on mobile, single column.

---

## Anti-Patterns (do NOT use)

- ❌ Jarvis / Iron-Man circular HUD, radar rings, concentric targeting circles
- ❌ Neon, hard saturated color, glow bloom, additive canvas blending
- ❌ Emoji as icons; use one consistent SVG icon family (Lucide)
- ❌ Invisible focus states, icon-only controls without accessible names
- ❌ Layout-shifting hovers, instant 0ms state changes
- ❌ Body text below 4.5:1; decorative particle color used for text
- ❌ Invisible-by-default content with no no-JS fallback (SEO/crawlers)
- ❌ Horizontal scroll on mobile; fixed-width containers

---

## Pre-Delivery Checklist (web)

- [ ] Searches relevant to the interface were run and verified (done above)
- [ ] Particle construct is the hero centrepiece; no circular HUD anywhere
- [ ] All text contrast ≥4.5:1 (verified: 16.7, 8.24, 8.77)
- [ ] No hard/saturated color, no glow
- [ ] Visible `:focus-visible` rings; keyboard order matches visual order
- [ ] `prefers-reduced-motion` renders static final state
- [ ] No emoji icons; consistent SVG icon set
- [ ] Touch targets ≥44px; no content hidden under sticky nav
- [ ] Tested at 375px, 768px, 1024px, 1440px; no horizontal scroll
- [ ] Fonts self-hosted or preconnected; no render-blocking third-party JS
- [ ] Canvas `aria-hidden="true"`; hero has real text alternative
- [ ] Every image has descriptive alt text (SEO deliverable)
- [ ] Unique title + meta description per page (SEO deliverable)
