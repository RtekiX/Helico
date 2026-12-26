# FlashGuide Design System — 「矿雾 · Mineral Light v5」

Reusable, borderless, low-chroma optical design system for cross-platform React Native (Android / iOS / Web, 60fps locked, Expo Go compatible).

## 1. Chroma Budget Pyramid
- **92% Area — Mineral Canvas & Ink** (`C ≤ 0.015`): Open cool-neutral mineral alabaster canvas `#F1F3F6` + slate-indigo ink ladder (`#12141B` / `#575D6B` / `#666D7C`).
- **6% Area — Low-Chroma Mineral Glaze Icons** (`C ≤ 0.075`): Unified muted mineral glazes shared across status discs and categories — zero traffic-light neon.
- **2% Area — Photography & Cinnabar Ritual Seal** (`C ≈ 0.14`): Mood/user cover photography and the single warm focal accent `#C44336` (`済` check-in seal & destructive alerts).

## 2. Zero-Border Tonal Surface Ladder
Hierarchy comes from calibrated luminance steps (`ΔL*`), **never** from `1px` wireframe strokes.

| Level | Role | Hex / RGBA | Usage (`borderWidth: 0`) |
| :--- | :--- | :--- | :--- |
| **L0** | Open Canvas | `#F1F3F6` | Main Plan & Memories background (with static zero-GPU top sky wash) |
| **Sheet** | Frosted Mineral Base | `#ECEEF2` (`0.80` iOS / `0.84` Web / `0.94` Android) | Tool & Composer bottom sheets |
| **L1a** | Recessed on Canvas/Sheet | `#E0E3EB` / `#E2E5EC` | Secondary pills, disabled CTA, close orbs, token chips |
| **L1b** | Recessed on White | `#EEF0F5` | Segmented track & secondary blocks on `#FFFFFF` detail surface |
| **L2** | Pure Ceramic | `#FFFFFF` | Detail reading surface, top orbs, composer input bar, dial orbs |
| **L3** | Single-Point Glass | `rgba(255,255,255,0.84)` + blur (`0.94` Android) | Floating bottom Tab Dock only (pauses Web blur when a frosted sheet opens) |
| **L4** | Obsidian Ink | `#12141B` | Primary CTAs, active dial orbs, FAB `+`, primary headlines |
| **On-Media** | Smoked Optics | `rgba(14,17,26,0.72)` / `rgba(255,255,255,0.16)` | Pills & controls over photography/mood covers (zero white wireframe rings) |

**Strict 2-Item Border Whitelist**:
1. `0.5px` anti-bleed inner hairline on full-bleed photography cards (prevents bright snow photos from melting into `#F1F3F6`).
2. `0.5px` top specular catch on the single L3 floating Tab Dock and frosted sheet top curve.

## 3. Unified Slash Temporal Grammar (`tabular-nums`)
- **Open-Canvas List Left Column** (`52pt` fixed, left-aligned, zero box/bar): Line 1 **`27`** (`22pt / 700 / #12141B`), Line 2 **`12月 周六`** (`11pt / 500 / #666D7C`).
- **Standalone Year Divider**: **`2027`** (`24pt / 700 / tabular-nums / #12141B`) breathing directly on `#F1F3F6` with `24pt` top spacing.
- **Hero & Composer Preview Eyebrow** (anchored inside bottom exponential dark scrim `44% → 100%`, contrast ≥ `6.8:1` even on pure white photos): **`12/25 周四 · 18:00`** (no duplicate "今日" label).
- **Detail / Archive**: **`2026/12/25 周五`** (inside yearly Memories groups: **`12/25 · 东京`**).

## 4. Mineral Duotone SVG Icon Constitution (`src/ui/AppIcon.tsx`)
- **Grid**: `24×24` viewBox, `20×20` optical safe area.
- **Stroke**: Single uniform weight `1.85px` (`1.95px` active), `strokeLinecap="round"`, `strokeLinejoin="round"`.
- **Duotone Mass**: Layer 1 `100%` outline + Layer 2 `16%` (`14%` issued / `18–20%` active) translucent inner fill. Zero muddy background `halo` blobs.
- **Mineral Glaze Status Discs (`30×30pt` borderless circle, `hitSlop={7}` → `44pt` target)**:
  - `待抽` (Rock Ochre): disc `#EAE6DF` / icon `#7D6340` — hourglass with lower-chamber sand tint
  - `中选` (Mineral Indigo): disc `#E2E7F0` / icon `#3D5482` — notched ticket
  - `出票` (Mineral Slate): disc `#E5E8EE` / icon `#5A6170` — matching notched ticket + checkmark
  - `免票`: silent / omitted

## 5. Concentric Radii & Geometry Grammar
- **Circles (`9999pt`) = Micro Interactive Controls**: top orbs, status discs, composer dials, Hero nav orb, `済` seal, FAB `+`.
- **Pills (`9999pt`) = Actions & Navigation**: primary/secondary buttons, filter chips, Dock (`r=28` outer, `5pt` pad, `r=23` inner lens).
- **Cards & Surfaces**: Sheet top `28pt`, Hero `26pt`, Memory/Preview card `22pt`, Input/ephemeral row press slab `16pt`.

## 6. Crisp Kinetic Motion (`src/theme/motion.ts`) & In-Tree Sheet Host
Single physics truth (`useNativeDriver: Platform.OS !== 'web'`, all regular springs $\zeta \in [0.89, 0.94]$):
- **T1 Instant Tap**: press-in `55ms ease-out`, press-out `spring(k:680, c:38, m:0.65)` ($\zeta = 0.904$, ~`135ms`).
- **T2a Sheet Enter**: `spring(k:420, c:34, m:0.75)` ($\zeta = 0.91$, ~`220ms`), travel capped at `min(sheetHeight, 300px)`.
- **T2b Sheet Exit**: `timing(140ms, Easing.out(cubic))` — fast start, strictly faster than enter.
- **T2c Fluid Lens**: `spring(k:580, c:36, m:0.70)` ($\zeta = 0.893$, ~`155ms`).
- **T3 Micro / Ratchet**: `timing(110ms, Easing.out(cubic))`; ticket disc uses `±8px / 150ms` coaxial vertical ratchet swap.
- **T4 Ritual Seal (`済` only)**: `spring(k:480, c:19, m:0.70)` ($\zeta = 0.518$).
- **Zero-Delay Rules**: Local static textures render at `0ms` (no scale/fade); main tabs stay mounted (`display` toggle, `0ms` switch); zero list stagger.
- **In-Tree Sheet Host (`BottomSheet.tsx`)**: Zero RN `<Modal>` — single-tree overlay (`zIndex`: Content `1` → Dock `20` → Primary Sheet `40` → Secondary Sheet `50` → Toast `60`), `0ms` sheet handoff, GPU-only `translateY` keyboard avoidance clamped to safe area (`360×640` never clips header), and Android `BackHandler` + accessibility shielding.
