---
name: OneClick Credentials
description: Request school documents online and track every stage to pickup.
colors:
  primary: "oklch(0.553 0.195 38.402)"
  primary-dark: "oklch(0.47 0.157 37.304)"
  primary-hover: "oklch(0.553 0.195 38.402 / 0.8)"
  primary-text: "oklch(0.553 0.195 38.402)"
  primary-text-dark: "oklch(0.705 0.213 47.604)"
  primary-foreground: "oklch(0.98 0.016 73.684)"
  background: "oklch(0.985 0 0)"
  background-dark: "oklch(0 0 0)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(1 0 0)"
  card-dark: "oklch(0.145 0 0)"
  muted: "oklch(0.961 0 0)"
  muted-foreground: "oklch(0.52 0 0)"
  secondary: "oklch(0.967 0.001 286.375)"
  destructive: "oklch(0.58 0.22 27)"
  destructive-text: "oklch(0.52 0.21 27)"
  destructive-text-dark: "oklch(0.75 0.18 22)"
  tone-warning-bg: "#fef3c7"
  tone-warning-bg-dark: "#451a03"
  tone-warning-text: "#92400e"
  tone-warning-text-dark: "#fcd34d"
  tone-info-bg: "#dbeafe"
  tone-info-bg-dark: "#172554"
  tone-info-text: "#1d4ed8"
  tone-info-text-dark: "#93c5fd"
  tone-success-bg: "#d1fae5"
  tone-success-bg-dark: "#022c22"
  tone-success-text: "#047857"
  tone-success-text-dark: "#6ee7b7"
  status-pending: "#d97706"
  status-processing: "#2563eb"
  status-ready: "#10b981"
  status-completed: "#047857"
  status-rejected: "#dc2626"
  status-cancelled: "#b91c1c"
  border: "oklch(0.87 0 0)"
  input: "oklch(0.81 0 0)"
  ring: "oklch(0.55 0 0)"
  chart-1: "oklch(0.837 0.128 66.29)"
  chart-2: "oklch(0.705 0.213 47.604)"
  chart-3: "oklch(0.646 0.222 41.116)"
  chart-4: "oklch(0.553 0.195 38.402)"
  chart-5: "oklch(0.47 0.157 37.304)"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.375
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    letterSpacing: "0.05em"
  badge:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.625rem"
  xl: "0.875rem"
  2xl: "1.125rem"
  3xl: "1.375rem"
  4xl: "1.625rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
    typography: "{typography.body}"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
    typography: "{typography.body}"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
    typography: "{typography.body}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
    typography: "{typography.body}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
    typography: "{typography.body}"
  badge-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.4xl}"
    padding: "2px 8px"
    height: "20px"
    typography: "{typography.badge}"
---

# Design System: OneClick Credentials

## Overview

**Creative North Star: "The Visible Queue"**

OneClickCredentials replaces a physical registrar queue with a visible one. Every request sits at a known stage — Submitted, Processing, Ready, Completed — under one reference number, and the interface's job is to keep that queue legible: to students checking progress on a phone, and to registrar staff working the line from a desktop. The design stays calm and trustworthy because the documents are official and the student is usually anxious; nothing in the system should feel like a sales page inside the app.

The visual language is a clean paper-and-ink system warmed by a single signal color. Surfaces are near-white with hairline borders and flat, ring-outlined cards; text is Geist at compact, highly legible sizes; and Registrar Orange is spent sparingly on the action or stage that needs attention — the primary button, the current step, the link that moves the request forward. Marketing surfaces (landing) breathe more: larger type, wider sections, and soft shadows on hover. App surfaces (dashboard, admin) tighten up: smaller controls, denser tables, status badges doing the talking.

**Key Characteristics:**
- One accent color, used as a signal — never as decoration across whole surfaces
- Flat at rest; depth from hairline rings and tonal shifts, shadows only on hover and overlays
- Compact, quiet components: 32px controls, small status text, mono reference numbers
- Paper-white surfaces with near-black ink in light mode; inverted paper in dark mode
- Status always carried in words (badge labels, progress stages), never in color alone

## Colors

A paper-and-ink neutral ground with one warm orange signal. There is no secondary brand accent; the remaining hues are functional — chart steps descending from the primary, and the status palette (emerald, sky, amber, destructive) that marks request stages.

### Primary
- **Registrar Orange**: The signal color. Primary buttons, links, the current progress stage, focus-adjacent accents, and chart steps. Dark mode uses its deepened sibling, **Registrar Orange Deep**, so the signal survives the inverted ground. Dark-mode orange *text and icons* use the lightened **Registrar Orange Text** step instead, because the deepened fill token does not meet contrast on a dark ground; the fill token stays for button backgrounds behind near-white text.

### Neutral
- **Paper**: Geist grounds borrowed from Vercel (fetched from vercel.com): page ground is background-200 (`#fafafa` light / `#000` dark), card and sidebar surfaces are background-100 (`#fff` light / `#0a0a0a` dark), quiet fills are gray-100 (`#f2f2f2` light / `#1a1a1a` dark). App shells paint the page ground (`bg-background`); the old full-field muted wash is what read as dirty white.
- **Ink**: Primary text, mirroring Paper across themes.
- **Muted Ground**: Section alternation, card footers, and quiet fills behind content. Table tones use the foreground-alpha scale below, not Muted Ground.
- **Muted Ink**: Secondary text — descriptions, captions, empty states. Never for essential status.
- **Hairline**: Borders and dividers at low opacity; the system's main separator.
- **Focus Ring**: The neutral ring shown around focused controls, paired with the control's border.

### Functional Status
- **Ready Emerald**, **Processing Sky**, **Pending Amber**: Each request stage gets a tinted pill — translucent fill, matching border, dark-enough text in both themes. Rejected and Cancelled share the destructive tint. Attention tones (warning/info/success chips) are theme tokens (`--tone-warning-*`, `--tone-info-*`, `--tone-success-*` bg/text pairs, each with a dark variant). Request-status badge tints remain literal Tailwind palette utilities with hand-paired dark variants — a documented exception; promote them to tokens only if the status set grows. The admin dashboard's status bars fill from shared `--status-*` tokens (each with a dark variant) in the same hues, and both role areas render status through the same tinted-pill signature. Text on the destructive tint uses the dedicated `--destructive-text` token so tinted badges clear AA contrast in both themes; the fill token alone does not.

**Email Exception.** Transactional emails use their own documented hex palette in `email-layout.tsx` (email clients require inline styles). It is the one deliberate exception to the token system — keep its brand value in sync with Registrar Orange when either changes.

### Named Rules
**The Signal Rule.** Registrar Orange appears on at most the one element that carries the action or the current stage on any screen — a single primary button, one progress segment, one link. Its rarity is what makes it read as "act here" and "you are here".

## Typography

**Display Font:** Geist (with system sans fallback)
**Body Font:** Geist (with system sans fallback)
**Label/Mono Font:** Geist Mono (with system mono fallback)

**Character:** One humanist-geometric family does everything; the mono companion is reserved for machine-shaped data. The pairing reads competent and contemporary, never bureaucratic — tight tracking on the big marketing headlines, plain readable sizes everywhere else.

### Hierarchy
- **Display** (bold, tight tracking, single-height leading): The landing hero headline only. Scales from a large mobile size up through tablet to the top step on desktop.
- **Headline** (bold, tight tracking): Section titles on the landing page and page titles in the app. Steps up across breakpoints on marketing surfaces; stays at the smaller steps inside the app.
- **Title** (medium): Card titles and the wordmark. Semibold at brand scale in the header.
- **Body** (regular at 0.875rem leading 1.43 in the app; 1rem on marketing copy): Paragraphs, form text, table cells. Supporting copy drops to Muted Ink at the same size.
- **Label** (mono, 0.75rem, wide tracking, uppercase): Eyebrow labels above section headings. UI labels in the app are Geist at body size, medium weight.

### Named Rules
**The Tabular Rule.** Reference numbers, prices, and timestamps are set in mono with tabular figures. If a number will be compared, scanned, or copied into a follow-up, it is mono.

## Layout

Marketing pages use a single centered column capped at 72rem with 16px side padding on phones rising to 24px on larger screens, stacked full-width sections separated by hairline bottom borders. Sections alternate between the paper ground and a barely-there muted wash, with vertical padding of 64px on phones and 80px on desktop; the hero gets extra air. Inside sections, content grids collapse to one column on phones and open to two or four columns at tablet and desktop widths.

App surfaces switch to a sidebar-plus-main shell: a fixed navigation rail, a slim top bar with global search and actions, and content in a fluid column of stacked cards and tables. Spacing follows a 4px base rhythm — 16px card padding and gaps in the app, 24px inside landing cards. The student flow is designed phone-first (single column, thumb-reach actions); the admin flow is designed desktop-first (dense tables, multi-column stat cards) and must merely hold together, not shine, on narrow screens.

## Elevation & Depth

Flat by default. Surfaces separate with a 1px hairline ring at low opacity and with tonal steps between ground, card, and muted fills — the system reads like stacked paper, not floating panels. Shadows exist only as a response: landing feature, pricing, and document cards gain a soft shadow and a slight lift on hover, the hero tracker carries a resting large shadow as the page's showcase object, and overlays (dialogs, popovers, menus) shadow as floating layers above the page.

### Shadow Vocabulary
- **Hover Lift** (`shadow-lg` with a small upward shift): Landing feature and pricing cards on hover.
- **Hover Glow** (`shadow-md`): Document list rows on hover.
- **Showcase** (`shadow-lg` at rest, `shadow-xl` on hover): The hero request-tracker preview card.
- **Overlay** (dialog and popover shadows from the component library): Modal and floating layers only.

### Named Rules
**The Flat-by-Default Rule.** App cards and panels never carry a resting shadow. If a surface needs to stand out in the app, change its tone or ring — shadow is reserved for hover response, the landing showcase, and overlays.

## Shapes

A single rounded-rectangle language scaled from one base radius. Controls (buttons, inputs) sit at the base radius; cards step up; badges go fully pill-shaped. Corners are gently curved everywhere — nothing is square-sharp, nothing is cartoon-round. Borders are 1px hairlines at reduced opacity; cards clip their contents so imagery follows the same corner. The progress tracker is the one geometric signature: a thin rounded bar segmented per stage, with a filled disc and check on completed steps.

## Components

### Buttons
Compact and quiet, built to sit in dense registrar screens without shouting. Default height is 32px at desktop widths with a 44px minimum at phone widths (large 36px, likewise 44px on phones, for landing calls to action), text at body size in medium weight, icons sized to the text line and never animated independently. The xs/sm compact variants (24–28px) are a deliberate dense exception for grouped secondary controls: they meet the WCAG 2.5.8 AA 24px floor but not the 44px guidance — the primary sizes above are the touch targets. Primary is Registrar Orange with near-white text; hover softens the fill to 80% opacity; pressing nudges the button down 1px. Outline buttons are paper-filled with a hairline border; ghost buttons fill only on hover; destructive is a translucent red tint with red text, never a solid red block. Focus shows a 3px translucent neutral ring. Disabled controls fade to half opacity. The Signal Rule applies: one primary button per view wherever possible.

### Chips
Pill-shaped, 20px tall, extra-small medium text, used for counts and short states at a glance. The default chip is solid Registrar Orange; the outline variant is the base for status pills.

### Cards / Containers
Stacked paper: paper fill, generous-but-tight 16px padding, the card radius, and a hairline ring instead of a shadow or border. Headers stack a medium title over a muted-ink description; footers sit on a muted wash behind a hairline top border. Landing cards grow to 24px padding and earn their resting borders and hover shadows (see Elevation). `CardTitle` renders a div by default; pass `as="h2"` or `as="h3"` when the title is a section heading so it enters the heading outline.

### Tables
One foreground-alpha scale paints every table tone (`src/components/ui/table.tsx`), so steps adapt to card or page ground in both themes: header/footer and hover at 8% (Geist gray-alpha-200), zebra stripe on even rows at 4% (`nth-child(even of :not([aria-hidden=true]))`, so hidden skeleton rows don't consume parity), selected row at 12%. Mixing the `muted` token into this scale inverted the hierarchy — the stripe read darker than the header — so do not reintroduce muted-token fills here. `AdminActivityFeed` rows reuse the same 4%/8% steps.

### Wide Form Dialog
Use `DialogContent layout="wide-form"` from `src/components/ui/dialog.tsx` for a task form with two natural groups, such as account details and temporary password. Stack the field groups on narrow screens; use two columns from `md` when the form benefits from them. Put `DialogFooter` last inside the form to keep its actions visible while scrolling at `md` and up. Use a `DialogTitle`, a concise `DialogDescription`, and one primary submit action. Compact dialogs use the default layout.

### Inputs / Fields
32px tall at desktop widths (44px minimum at phone widths), transparent fill (paper in dark mode), hairline border, base radius, and 16px text on phones dropping to 14px on desktop so mobile never zooms. Placeholder text sits in Muted Ink. Focus gets the same 3px neutral ring as buttons; invalid fields switch border and ring to destructive red. Labels are body-size medium Geist above the field; helper and error text follows in smaller muted or destructive text.

### Navigation
The public header is a sticky 64px bar: hairline bottom border, paper ground at 95% opacity with a light blur, wordmark left, theme toggle and account button right, and a skip-to-content link as the first focusable element. App navigation is a labeled sidebar (desktop) collapsing to a top bar with a menu trigger (phone); the top bar carries global search, theme toggle and account, and the sidebar's active item (aria-current) names the current page. Active states use the muted fill, not the accent — the Signal Rule keeps orange out of persistent chrome.

### Request Status Badge (signature)
The pill that carries the Visible Queue metaphor: a translucent tinted fill with matching border and theme-aware dark text for each stage — emerald for Ready, sky for Processing, amber for Pending, destructive for Rejected/Cancelled, quiet muted for anything else. The stage name is always written out in the pill; color is reinforcement, never the only carrier.

### Progress Tracker (signature)
Four stages — Submitted, Processing, Ready, Completed — drawn as segmented hairline bars: completed segments fill with Registrar Orange and a check disc, the current segment fills at reduced opacity (pulsing on the landing preview), upcoming segments stay as empty track. The reference number and dates sit beside it in mono, per the Tabular Rule. The same tracker appears in the hero preview and the student's transactions view, so the metaphor reads identically before sign-in and after.

## Do's and Don'ts

### Do:
- **Do** spend Registrar Orange on one action or current stage per screen, per the Signal Rule.
- **Do** separate app surfaces with hairline rings and tonal steps; reserve shadows for hover, the landing showcase, and overlays.
- **Do** set reference numbers, prices, and timestamps in mono with tabular figures.
- **Do** write the request stage in words inside its badge; let color reinforce, never replace, the label.
- **Do** keep app controls compact at desktop sizes (32px) with a 44px minimum at phone width, and marketing controls generous (36px+); density is part of the register distinction.
- **Do** use the token scale (Paper, Ink, Muted, Hairline) for every new surface instead of introducing raw grays.

### Don't:
- **Don't** introduce a secondary brand color; chart steps and status hues are functional only.
- **Don't** add resting shadows to dashboard or admin cards — flat by default in the app.
- **Don't** set essential status or error meaning in color alone; every tinted badge and progress segment carries text.
- **Don't** use display-size type inside the app; the top steps belong to the landing hero and section titles.
- **Don't** make corners square or fully round outside the badge pill — stay on the radius scale.
- **Don't** copy the landing page's airy spacing into registrar screens; admin density is a feature, not a flaw.
