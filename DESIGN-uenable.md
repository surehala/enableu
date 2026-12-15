# Uenable Design System — V1.1

**Status:** Approved creative direction; implementation specification · V1.0 15 December 2026, V1.1 15 December 2026 (founder quotes, hero decision)  
**Scope:** Mobile-first responsive web application / PWA · Light theme · Free assistive-equipment sharing and donations  
**Audience:** Claude, product designers, frontend engineers and QA  
**Brand display:** `uenable` wordmark asset; use `Uenable` in running text.

## 0. Instructions for Claude (read first)

This document is the source of truth for visual and interaction design. Inspect the existing repository, routes, components, theme, dependencies and accessibility patterns before changing code. Preserve the existing framework, backend, authentication, data model, routing, business rules and working functionality. Do not migrate frameworks or add dependencies merely to match this guide. Implement tokens centrally using the existing styling architecture (CSS custom properties, theme configuration or equivalent); map existing components to semantic tokens, then migrate screen by screen. Reuse existing accessible primitives. Avoid hard-coded one-off colours and dimensions. Where a feature described here is absent, treat it as a pattern for future work, not authorization to implement it. Ask before altering business logic or schema. Do not overwrite the original Starbucks reference or existing logo. Use the actual `uenable-logo-colour.png` asset or an approved vector version, not a retyped imitation.

Priority order: user safety and accessibility > existing functional requirements > this visual specification > visual board. The visual board is illustrative, not a pixel-perfect or textual authority. No price, sale, rent, checkout, payment or commercial marketplace UI in the current free-sharing experience. Never fabricate verification, availability, impact counters, response times or listing data. Do not introduce a public contact number or address without the existing consent rules.

## 1. Visual theme & atmosphere

**Warm, human, contemporary, inclusive and trustworthy.** Uenable is a community platform that helps useful assistive equipment reach another person. It is not a medical portal, charity appeal or retail shop. Communicate agency and practical support rather than pity, exaggerated celebration or clinical sterility.

The original Starbucks reference informs the disciplined colour roles, warm surfaces, full-pill actions, restrained depth, whitespace, responsive composition and explicit component rules. Do not carry over its retail, Rewards, coffee, green branding, proprietary typefaces or floating order CTA. Uenable has its own purple-led identity, a restrained magenta accent, deep indigo, warm off-white and pale lavender. Use solid surfaces; avoid structural gradients, glass effects, heavy shadows and excessive decorative icons.

Key characteristics:
- One dominant primary action per region; secondary actions are outlined or text links.
- Warm canvas, white cards, lavender selected surfaces, indigo feature bands; avoid colouring every surface purple.
- Rounded cards and full-pill buttons; functional controls are clearly bounded.
- Human-centered photography for the homepage; simplified flat editorial illustrations for onboarding.
- Accessible reading rhythm, generous touch targets and visible focus states.
- Mobile-first discovery, giving and requesting; progressive enhancement for desktop.

## 2. Colour palette & roles

The three source colours below are the most frequent opaque chromatic RGB values sampled from the supplied 256 × 76 PNG logo. All other values are proposed system extensions, not sampled brand colours.

| Token | Hex | Role |
|---|---|---|
| `brand-purple` | `#7951A1` | Exact logo purple; primary action, links, active nav |
| `brand-magenta` | `#D23695` | Exact logo magenta; decorative connection accents, not normal text on white |
| `brand-indigo` | `#282569` | Exact logo indigo; dark hero, footer, strong brand headings |
| `primary-hover` | `#67418D` | Primary hover and strong purple |
| `primary-pressed` | `#523373` | Primary active/pressed |
| `accent-strong` | `#A51D70` | Accessible magenta text/icon when necessary |
| `surface-lavender` | `#F4EFF9` | Selected cards, subtle utility sections |
| `surface-lavender-strong` | `#E8DDF2` | Decorative wash, selected chip fill |
| `canvas` | `#F7F5F0` | Warm off-white primary background |
| `surface` | `#FFFFFF` | Cards, inputs, dialogs |
| `surface-muted` | `#EFEBE5` | Alternate neutral section |
| `ink` | `#242230` | Primary body/headings |
| `ink-muted` | `#625D70` | Metadata, help text, placeholders |
| `border` | `#DCD6E2` | Decorative separators/card edges only |
| `control-border` | `#857D90` | Interactive control outline |
| `focus` | `#282569` | Visible focus on light surfaces |
| `on-dark` | `#FFFFFF` | Main text on indigo |
| `on-dark-muted` | `#E8E5F5` | Secondary text on indigo |
| `success` / `success-bg` | `#236440` / `#E6F3EA` | Confirmed action, available/verified where factual |
| `warning` / `warning-bg` | `#835400` / `#FFF1D6` | Pending, review, caution |
| `danger` / `danger-bg` | `#A32638` / `#FDECEF` | Error, destructive action |
| `info` / `info-bg` | `#315A89` / `#EAF1FB` | Informational messages |
| `disabled-bg` / `disabled-ink` | `#ECE8EF` / `#625D70` | Disabled controls, with actual disabled semantics |

### Role discipline
Primary purple for actions and interactive emphasis; deep indigo for feature surfaces; magenta for small brand flourishes and accent-strong for meaningful text. Semantic colours communicate state, not brand. Use text + icon or border/state cue, never colour alone. Lavender is a surface, not a low-contrast text colour. Use warm canvas for page rhythm, white for functional surfaces. On indigo, use white primary button with indigo text, white outline secondary; do not place purple filled buttons directly on indigo. Underline body links. No blanket opacity on readable text.

### Contrast reference (calculated WCAG relative luminance)
| Pair | Ratio | Usage |
|---|---:|---|
| White / brand purple | 5.99:1 | Primary CTA |
| Brand purple / canvas | 5.50:1 | Links |
| Brand purple / lavender | 5.30:1 | Selected controls |
| White / indigo | 13.47:1 | Dark bands |
| White / brand magenta | 4.47:1 | Fails normal text AA; decorative only |
| White / accent strong | 6.98:1 | Accessible magenta alternative |
| Muted ink / canvas | 5.81:1 | Metadata |
| Control border / white | 3.94:1 | Control boundary |
| Success / success-bg | 6.19:1 | Status |
| Warning / warning-bg | 5.82:1 | Status |
| Danger / danger-bg | 6.37:1 | Status |

Ratios rounded; check actual foreground/background combinations including overlays, focus, hover and selected states. Normal text ≥4.5:1, large text ≥3:1, meaningful non-text UI boundaries ≥3:1 against adjacent colours. Decorative borders are exempt only when they are not needed to identify the control. No dark mode in V1 unless already supported; do not silently break an existing theme.

## 3. Typography

Primary: `Manrope, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. Use weights 400, 500, 600, 700, 800; preferably existing local/variable font assets, otherwise use appropriate font loading with `font-display: swap`. Do not block text on font load. Manrope does not cover every Indian script: use `Noto Sans Kannada` for `kn`, `Noto Sans Devanagari` for `hi`, plus system fallbacks. Preserve existing translations and use language attributes. No forced uppercase or negative tracking for Indian scripts. Use default user font size (1rem = 16px at browser default), not a 62.5% root override.

| Role | Mobile | Desktop | Weight | Line height |
|---|---:|---:|---:|---:|
| Hero display | 32px | 48px | 800 | 1.2 |
| H1 page | 28px | 36px | 700 | 1.25 |
| H2 section | 24px | 28px | 700 | 1.3 |
| H3/card title | 18px | 20px | 700 | 1.4 |
| Body large | 18px | 18px | 400–500 | 1.6 |
| Body | 16px | 16px | 400–500 | 1.6 |
| Button/field | 16px | 16px | 600–700 | 1.4 |
| Label/metadata | 14px | 14px | 500–600 | 1.5 |
| Caption | 12px | 12px | 500 | 1.5 |

Use rem equivalents in CSS; allow user zoom. Body tracking normal; display tracking optionally -0.02em in Latin only. Avoid 12px for instructions, error messages, consent or critical content. Comfortable line length 45–75 characters on desktop. Use sentence case, descriptive labels, plain language, logical headings; avoid truncating vital facts. Tabular digits for OTP, dates or counts where supported. Keep line heights generous for multilingual content.

## 4. Components & states

### 4.1 Buttons and links

| Variant | Surface / label / border | Use |
|---|---|---|
| Primary | purple / white / purple | Find equipment, Request equipment, Verify & continue, Submit listing |
| Secondary | white or canvas / purple / purple | Give something, Save equipment, alternate action |
| Tertiary | transparent / purple / none | View all, Edit, Resend code |
| Inverse primary | white / indigo / white | Primary action on dark band |
| Inverse secondary | transparent / white / white | Secondary on dark band |
| Destructive | danger / white / danger | Confirm removal only; prefer secondary until confirmed |
| Disabled | disabled-bg / disabled-ink / control-border if needed | Unavailable action; explain reason nearby |

Full-pill radius 999px; min-height 48px (primary 52px); horizontal padding 20–24px; icon 20px with 8px gap; 16px/700 label. Small controls retain 44px minimum hit area. Use content width desktop; full width on narrow screens when appropriate. Hover primary `#67418D`, pressed `#523373`; outline hover lavender. Focus-visible 3px ring + 2px offset, white ring on dark. Active motion optional subtle `scale(.98)` for 120ms; remove under reduced motion. Loading retains dimensions and label context, exposes busy state, prevents duplicate submit. Use real buttons for actions, links for navigation. Never nest interactive elements. Icon-only controls require accessible names and 44–48px target.

### 4.2 Cards and listing tiles
- White, 16px radius, 1px decorative border, optional low elevation. 16px inner padding, 12px internal gap. A 4:3 equipment photograph with 12px inner corners or flush clipped top. Preserve full device when possible; avoid cropping essential parts. Title 18/700, area and condition 14/500, availability status with text. No pricing. Provide clearly labeled Save action where supported. Card link and Save are separate accessible targets.
- Grid card example: Manual wheelchair · Good condition · Jayanagar, Bengaluru · Available · Request equipment. Example content is illustrative only; production reads actual data.
- Category tile: 48px icon or equipment thumbnail, text label, optional verified count; selected lavender + purple outline/checkmark. Suggested categories: wheelchairs, walking aids, bathing/toileting aids, rehabilitation aids, other equipment; use existing taxonomy.
- Community/impact card: verified values only; no fabricated numbers. Partner/CSR card may have approved logo and descriptive copy; no implied endorsement.

### 4.3 Inputs, selection and forms
- Persistent visible label above field; 16px input text, 14px/600 label, 14px help/error. 52px min height, 12px radius, 1px control-border, white fill, 12–16px padding. Focus purple 2px border + focus ring. Placeholder is an example, not label. Required field marked in text; native required semantics where applicable. Error: danger border, descriptive message and programmatic association. Success only after actual validation; do not display colour alone.
- Textarea min-height 120px, grows as needed. Select uses native control or accessible existing listbox; 48–52px height, visible chevron. Search field: search icon, clear button with accessible name, optional submit; preserve typed values on navigation where existing flow supports it.
- Checkbox 22px box, radio 22px circle; selected purple with white check/dot; labeled hit row ≥44px. Toggle 48×28px plus visible state text if ambiguous. Do not replace explicit consent with a prechecked control. Filter chips min 44px hit area, pill; unselected white with control-border, selected lavender with purple text/outline + check.
- Upload: labeled add-photo tile, actual preview, progress/error/retry and remove action; accept existing permitted formats/limits. Do not require camera-only input. Avoid exposing identifying details in images; provide concise guidance.
- Forms single column mobile; use logical grouping desktop. Preserve entries after validation errors; error summary on long forms; focus first invalid field when appropriate. Do not block paste or autofill.

### 4.4 Mobile verification / OTP
Inspired by the supplied verification mock (page 1): focused header, verification illustration, code entry, resend, primary action. Replace legacy purple with tokens. White or warm canvas; 64–72px header, 64–96px simple illustration optional; H1 24–28px; masked destination; code field(s) 48–56px high, 12px radius, 8–12px gap. Prefer a single semantic input with visual digit slots; `autocomplete="one-time-code"`, `inputmode="numeric"`; allow paste and autofill. If using multiple inputs, handle keyboard, paste, deletion and screen reader labels correctly. Code length, resend cooldown, expiration and retries must come from actual auth implementation (legacy mock shows four digits; do not assume production uses four). Resend state and errors announced politely; no fake countdown. CTA Verify & continue; disable duplicate submission while pending. Provide change-number option where supported. Never log OTP or display a real code in examples.

### 4.5 Navigation
- Mobile top bar 64px minimum; logo left, language control/menu right, 16px gutters. Logo approx 112–144px wide with natural aspect ratio and clear space; use actual asset at sufficient resolution. Inner pages: back action, descriptive title, optional share/save. Desktop top bar 72–80px, max container 1200–1280px. Use white surface, quiet divider or shadow; no dark header on every screen.
- Bottom nav if existing app uses it: Home, Explore, Give, Profile (adapt existing routes); icon 24px + label 12–14px, active purple + non-colour indicator, 64px minimum plus safe-area inset. Avoid duplicating global nav in incompatible layouts. Use `aria-current="page"`. Keep content and focused elements above sticky nav/CTA, including on zoom and virtual keyboard.
- Breadcrumbs desktop for nested equipment pages; on mobile a labeled back link. Language selector exposes current language and native names where practical (English, ಕನ್ನಡ, हिन्दी); no flag-only language identification.

### 4.6 Equipment detail (PDP)
Use the supplied product-details mock (page 1) for information architecture only: gallery, title/location, key attributes, description, accordion, primary action, related equipment. Remove its buy/rent, prices, payment/shipping charges, retailer-specific warranty/return promises and vendor lead flow unless independently supported by current requirements. Show actual known equipment characteristics; distinguish donor-provided information from coordinator review. No implication of clinical suitability or certified safety simply because a listing was reviewed.

Order: back/title and Save/Share → image gallery (4:3 or 1:1, previous/next and position text; no autoplay) → equipment name → area (not precise address) → factual status → key attributes (type, condition, size/age suitability if known, brand if known) → description and condition notes → handover/collection details as supported → safety/fit guidance → primary Request equipment, secondary Save → related available equipment. Use chips for short facts; definition list for detailed specs. Accordion headers 48px min with chevron, proper expanded state. On desktop use 50/50 gallery/detail layout, related below; mobile stack and optionally sticky primary action with safe-area and reserved space. For unavailable items show explicit status and alternative discovery/request action. No public phone number before consent. Comments or direct messaging only if existing moderated features support them.

### 4.7 Discovery & requests
Search and location/category filters appear above results; display count only from actual results. Mobile filters in accessible bottom sheet or full-screen dialog; desktop inline/sidebar. Selected filters shown as removable labeled chips; Clear all and Apply actions, preserve selection. Request-not-found pattern: concise explanation + Request equipment action; notify only through consented and implemented channels. Parent/caregiver may request for someone else if existing flow supports it; avoid collecting unnecessary sensitive details.

### 4.8 Giving & listing review
Use clear steps: equipment type/details → photos → area/handover → review/submit, mapped to actual workflow. Show progress text (Step 2 of 4 only if true). Review screen summarizes entries with edit links. Status examples: Draft, Under review, Available, Reserved, Shared, Rejected/Needs changes; map to existing backend states, never invent states in code. Show reason and next step for corrections. If the service policy actually supports it, explain coordinator review usually within 72 hours; do not present as guaranteed. No payments. No commercial upsell.

### 4.9 Status, banners and feedback
- Status chip: 28–32px visual height, 8–12px horizontal padding, 12–14px/600, icon 14–16px + text, pill or 8px radius. Static badges are not buttons. Available/confirmed success; Under review warning; Reserved lavender; Shared neutral or success; error danger. Verified listing means only the scope of actual verification, not equipment certification.
- Inline alert: tinted semantic background, 12px radius, 16px padding, icon + title + description; optional action; do not hide essential information in toast. Error messages specific and recovery-oriented. Use `role="status"` for nonurgent dynamic updates; alerts for urgent errors where appropriate.
- Toast: max width ~360px, white/semantic surface, close target 44px, concise feedback; avoid placing above sticky controls; important errors persist inline. Do not rely solely on transient toast.
- Progress: determinate only with real data; otherwise indeterminate, accessible status text. Skeletons neutral, match layout, nonanimated under reduced motion. Empty states: small illustration/icon + useful title + clear next action. Error state: explanation + retry or alternative. Offline state: explain connectivity and unsent actions honestly; do not claim offline submission unless implemented.

### 4.10 Dialogs, sheets, accordions and tabs
Dialog white 20px radius, 24px padding desktop /16px mobile, max-width 480–560px; backdrop black ~40%; trap focus, Escape when appropriate, restore focus to trigger; title and description; content scrolls independently, close target 44px. Bottom sheet 20px top corners, visible close, safe-area inset, max height based on viewport; no drag-only dismissal. Confirm irreversible actions explicitly. Accordion 48px header and accessible expanded state; 160–240ms ease-out or no animation reduced motion. Tabs 48px target, text with 3px purple underline and selected semantics; keyboard navigation when implementing actual tabs. Do not use Buy/Rent tabs from legacy mock.

### 4.11 Homepage hero & onboarding
Hero desktop split 50/50 or 45/55; indigo copy panel with white text, photography panel, radius 20–24px; mobile stacked with compact photo (4:3 or 3:2) and copy/CTAs, no essential content embedded in image. Maintain the current working CTA hierarchy: Find equipment, Give something, free community messaging, Our story. Replace old green/yellow theme with purple/indigo and inverse actions. If existing site places text first on mobile, preserve action discoverability and test actual viewport rather than forcing image first. Hero heading 32/48px, max width ~22ch. No fake metrics.

Onboarding: one concept per screen (free sharing, nearby discovery, giving/review, safe/private/free). Use simplified flat editorial illustrations with consistent black/indigo outlines, pastel purple, muted coral, mustard, teal and green as illustration-only colours; generic city buildings, fewer elements, no landmarks, logo, captions, price tags or app chrome baked into assets. Actual headline, copy, progress and buttons are native HTML. Indicate current step with text or accessible label as well as dots. Allow Skip if supported; respect reduced motion.

### 4.12 Founder quotes (approved exception, V1.1)
The founders' own words on Our story (Rikhil and Savita Halarneker) are set in a handwriting face to feel personal, like a note written in blue pen. This is the only place a second typeface is used.

| Property | Value |
|---|---|
| Typeface | `Kalam` 400 (SIL Open Font License; self-hosted woff2, `font-display: swap`), fallback `"Noto Sans", cursive` |
| Colour | `pen-blue` `#1D3B8F` on white cards (contrast about 10:1) |
| Size / line height | 18px (1.13rem) / 1.55; never smaller |
| Element | `blockquote` inside the founder card; quote marks are part of the text; no vertical rule or border |
| Card header | 64px circular photo with 3px `brand-magenta` ring, name (H3), role line, optional LinkedIn link |

Rules: use it only for verbatim founder quotes that the founders have approved. Do not use it for headings, buttons, form text, legal text, translations into Kannada or Hindi (fall back to the body font), or long instructional copy. Always show the full quote; no "Read more" truncation.

### 4.13 Homepage hero decision (V1.1)
Approved 15 December 2026: split layout on desktop (indigo copy panel 45%, photo 55%), stacked on phones (photo first at 4:3, then the indigo copy panel with actions). No parallax or scroll-linked motion. No text over the photograph.

## 5. Layout principles

4px base spacing; semantic tokens below are rem at 16px default.

| Token | px | rem | Role |
|---|---:|---:|---|
| space-1 | 4 | .25 | Tight icon/text detail |
| space-2 | 8 | .5 | Inline gap |
| space-3 | 12 | .75 | Compact stack |
| space-4 | 16 | 1 | Mobile gutter/card padding |
| space-5 | 20 | 1.25 | Card/section inner |
| space-6 | 24 | 1.5 | Tablet gutter/group gap |
| space-8 | 32 | 2 | Major group gap |
| space-10 | 40 | 2.5 | Desktop gutter |
| space-12 | 48 | 3 | Section spacing |
| space-16 | 64 | 4 | Desktop section spacing |

Mobile 4-column conceptual grid, tablet 8, desktop 12. Max content width 1280px; reading/form width 560–720px. Outer gutters 16/24/40px, grid gaps 12–24px. No fixed content height when text can wrap. Use CSS logical properties and safe-area insets where needed. Radius scale: 8px small tags, 12px inputs/media, 16px cards, 20px dialog/sheet, 24px hero, 999px pill, 50% circular icon/avatar. Use whitespace before decorative dividers; avoid visual crowding.

## 6. Depth, motion and imagery

| Token | Value | Usage |
|---|---|---|
| elevation-0 | none | Most surfaces |
| elevation-1 | `0 1px 2px rgba(40,37,105,.06), 0 4px 12px rgba(40,37,105,.05)` | Optional card lift |
| elevation-2 | `0 2px 4px rgba(40,37,105,.08), 0 8px 24px rgba(40,37,105,.09)` | Sticky nav, popover |
| elevation-3 | `0 8px 20px rgba(40,37,105,.12), 0 20px 48px rgba(40,37,105,.12)` | Modal |

No excessive floating actions or persistent obstruction. Motion 120–200ms for feedback, 180–240ms overlays; avoid `transition: all`; prefer transform/opacity where appropriate. Honor `prefers-reduced-motion`; no automatic carousel motion. Keep focus and state transitions immediate and understandable.

Photography: authentic editorial, different age groups (children/teens/adults/older people), varied mobility needs, everyday settings, natural expressions, respectful agency. Not uniformly celebratory, pity-driven or staged superhero poses. Generic city or neighborhood, no recognizable landmark required. Avoid fake medical claims, inaccurate device geometry or unsafe use; check generated assets before publishing. Hero assets text-free and responsive (desktop 16:9 or 3:2, mobile 4:3 or 1:1 crop; art-direct where necessary). Listing photos must depict actual listed items; no generated replacement masquerading as actual item. Use responsive sizes, width/height or aspect ratio to avoid layout shift, lazy-load below fold, meaningful alt text; decorative images empty alt. Avoid stock imagery as evidence of verified exchanges.

## 7. Do's and don'ts

Do: centralize semantic tokens; preserve actual brand asset; use purple-led actions and restrained magenta; ensure clear hierarchy; show actual conditions/statuses; prioritize free sharing and consent; use visible labels and focus; support language expansion; test every important state; keep people represented with dignity.

Don't: retain Starbucks green, rewards or retail patterns; show prices or checkout; use raw magenta for white normal text; use colour-only states; hide focus; shrink touch targets; force fixed text height; bake UI copy into images; use excessive shadows, structural gradients, gratuitous motion or medical-style icon clutter; imply that coordinator review guarantees device safety; fabricate community counts or support commitments; expose personal details; rewrite business rules while styling.

## 8. Responsive and accessibility requirements

| Width | Layout |
|---|---|
| <480px | 16px gutter; single-column main content, 1–2 listing tiles only if readable; stack CTA; compact top bar |
| 480–767px | 16–24px gutter; 2 listing columns where fit |
| 768–1023px | 24px gutter; 2–3 listing columns; hero/detail split if content fits |
| ≥1024px | 40px gutter; 3–4 listing columns; desktop nav and optional filter sidebar |
| ≥1440px | cap content at 1280px; center, no uncontrolled text stretching |

Breakpoints are guidance, not device detection. Use content-driven CSS; support 320 CSS px width without unintended horizontal scroll (except legitimate scrollable media/data). Test 320, 360, 390, 768, 1024, 1440 widths, portrait/landscape and zoom. No fixed orientation. Touch targets design minimum 44×44 CSS px, preferably 48×48; WCAG 2.2 AA target-size requirement is 24×24 CSS px subject to exceptions, not the enhanced design target. Support text resizing 200%, reflow at 400% zoom/320 CSS px, text spacing overrides and OS font scaling without clipping. Keep sticky elements from obscuring focused content. Provide skip link, landmarks, semantic heading order, visible focus, keyboard access, logical order, accessible names, error associations, screen reader announcements and accessible authentication (paste/autofill). No drag-only interactions. Ensure accessible alternatives for any gestures. Set page `lang`, localized labels and script fallback. Do not require memory puzzles or transcription without accessible alternatives. Test with keyboard, VoiceOver/TalkBack and desktop screen reader; automated checks are necessary but not sufficient. WCAG 2.2 AA is a target, not a claim of certification. Validate actual implementation.

## 9. Agent prompt guide and implementation tokens

### CSS token baseline (adapt to existing architecture)

```css
:root {
  --brand-purple: #7951A1;
  --brand-magenta: #D23695;
  --brand-indigo: #282569;
  --color-primary: var(--brand-purple);
  --color-primary-hover: #67418D;
  --color-primary-pressed: #523373;
  --color-on-primary: #FFFFFF;
  --color-accent-strong: #A51D70;
  --color-canvas: #F7F5F0;
  --color-surface: #FFFFFF;
  --color-surface-muted: #EFEBE5;
  --color-selected: #F4EFF9;
  --color-selected-strong: #E8DDF2;
  --color-text: #242230;
  --color-text-muted: #625D70;
  --color-border: #DCD6E2;
  --color-control-border: #857D90;
  --color-focus: #282569;
  --color-feature: var(--brand-indigo);
  --color-on-feature: #FFFFFF;
  --color-on-feature-muted: #E8E5F5;
  --color-success: #236440; --color-success-bg: #E6F3EA;
  --color-warning: #835400; --color-warning-bg: #FFF1D6;
  --color-danger: #A32638; --color-danger-bg: #FDECEF;
  --color-info: #315A89; --color-info-bg: #EAF1FB;
  --color-pen-blue: #1D3B8F; /* founder quotes only, 4.12 */
  --color-disabled-bg: #ECE8EF; --color-disabled-ink: #625D70;
  --font-body: Manrope, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --space-1: .25rem; --space-2: .5rem; --space-3: .75rem;
  --space-4: 1rem; --space-5: 1.25rem; --space-6: 1.5rem;
  --space-8: 2rem; --space-10: 2.5rem; --space-12: 3rem; --space-16: 4rem;
  --radius-sm: .5rem; --radius-input: .75rem; --radius-card: 1rem;
  --radius-dialog: 1.25rem; --radius-hero: 1.5rem; --radius-pill: 999px;
  --target-min: 44px; --control-height: 3rem; --primary-height: 3.25rem;
  --shadow-card: 0 1px 2px rgba(40,37,105,.06), 0 4px 12px rgba(40,37,105,.05);
  --shadow-popover: 0 2px 4px rgba(40,37,105,.08), 0 8px 24px rgba(40,37,105,.09);
  --shadow-dialog: 0 8px 20px rgba(40,37,105,.12), 0 20px 48px rgba(40,37,105,.12);
  --motion-fast: 120ms; --motion-normal: 200ms;
}
:lang(kn) { --font-body: "Noto Sans Kannada", system-ui, sans-serif; }
:lang(hi) { --font-body: "Noto Sans Devanagari", system-ui, sans-serif; }
/* Apply --font-body in the relevant existing body/component styles. */
:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 2px; }
/* For dark surfaces, apply a white focus outline using existing surface selectors. */
```

### Component prompts
1. Primary CTA: Build a 52px minimum height full-pill button, brand purple, white Manrope 16/700, 24px horizontal padding, clear hover/pressed/focus/loading/disabled states. Label Find equipment. Reuse existing Button API.
2. Listing card: White 16px radius card on warm canvas, 4:3 actual equipment image, 18/700 title, area/condition, factual availability chip, Request equipment action, separately accessible Save. No price.
3. Hero: Responsive indigo copy panel with white/inverse action pair and authentic multi-generational photo; stack on mobile; use existing content and routes. No image text.
4. OTP: Persistent heading, masked destination, accessible code entry based on actual auth length, paste/autofill, clear error, resend state, purple Verify & continue. Preserve auth implementation.
5. Detail: Responsive gallery, name, general area, factual attributes, condition description, accordion, privacy-safe request CTA and related listings. Remove legacy retail patterns from new free-sharing UI, but do not delete backend functionality without explicit approval.
6. Filter sheet: 20px top corners, named dialog, labeled filters, clear/apply actions, focus management, keyboard access and real result count only.
7. Donation review: photo upload previews, labeled fields, step progress based on actual flow, review summary and factual submission status. Keep existing validation, data and consent.
8. Empty/error: concise title and helpful explanation, one recovery action; do not invent results or claim notifications sent without actual confirmation.

### Migration and acceptance checklist
- Inventory existing screens/components and note divergences; preserve working flows.
- Add tokens and typography/fallbacks; migrate shared button, field, card, nav and state primitives first.
- Apply to homepage, browse/filter, details, request, give, verification and account screens where present.
- Verify all states: default, hover, focus, pressed, disabled, loading, empty, error, success, offline, long translation; validate contrast on actual surfaces.
- Check responsive layout, touch/keyboard/screen reader, zoom, reduced motion, safe-area and sticky focus.
- Test existing auth, search, listing, request, consent and navigation; no regressions. Run existing lint/build/tests. Report files changed, unresolved gaps, and screenshots if available.
- Never treat an illustrative board as evidence of implemented features; use the exact tokens in this file.

## 10. Source notes and known gaps

- `DESIGN-starbucks.md`: source structure and design principles (sections 1–9); not a source of Uenable brand colours or product requirements.
- `uenable-logo-colour.png`: exact dominant opaque RGB samples: purple (121,81,161), magenta (210,54,149), indigo (40,37,105). PNG is low resolution; obtain approved high-resolution/vector asset for larger usage rather than redrawing it.
- `Product-details rent.pdf`, page 1: legacy visual reference for gallery, location, attributes, description, disclosure and related equipment; commercial elements excluded from current model by user decision.
- `verification-filled.pdf`, page 1: verification hierarchy and code entry reference; actual auth code length remains implementation-dependent.
- `Image-Style(1).jpg`: flat, colourful inclusion illustration inspiration; previous user direction favours simplified text-free generic-city illustrations and authentic hero photos.
- Current homepage screenshot: reference for copy hierarchy and Find equipment/Give something actions; old dark green/yellow palette superseded by approved purple-led strategy.
- Actual repository, supported features, auth policy, language assets, data model, review SLA and implementation accessibility have not been inspected in this design task. Confirm in code and with product owner; do not fabricate. All extended tokens and component measurements are design proposals under the approved direction, not extracted from production.
