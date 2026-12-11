# Redesign implementation notes

Working rules for building `HANDOFF.md` in quran-web (branch `feat/redesign`).

## Tokens

The handoff's tokens live in `app/assets/css/main.css` (`@theme static`) under names that don't collide
with the paper/sage tokens the mushaf, book and spread modes still use:

| Handoff | Tailwind class stem | Value |
|---|---|---|
| `--bg` | `canvas` (`bg-canvas`) | #FFFFFF |
| `--surface` | `surface` | #F7F7F8 |
| `--surface-2` | `surface-2` | #F4F4F5 |
| `--surface-panel` | `surface-panel` | #FCFCFC |
| `--border` | `line` (`border-line`) | #E4E4E7 |
| `--divider` | `hairline` | #F2F2F3 |
| `--ink` | `fg` (`text-fg`, `bg-fg`) | #111418 |
| `--text-2` | `fg-2` | #3F3F46 |
| `--muted` | `fg-muted` | #6B6B70 |
| `--muted-2` | `fg-subtle` | #8E8E93 |
| `--on-dark-muted` | `on-dark-muted` | #A1A1A6 |
| (added) | `danger` | #A13A2C (6.9:1 on white; error text) |
| `--emerald` | `accent` | #0A7D5A |
| `--emerald-tint` | `accent-tint` | #E8F5EF |
| `--playing-bg` | `playing` | #F3FAF6 |
| `--playing-ring` | `playing-ring` | #D5EBDF |
| `--neon` | `neon` | #3DFF8B |
| `--neon-glow` | `neon-glow` | rgba(61,255,139,.45) |
| segmented shadow | `shadow-seg` | 0 1px 3px rgba(17,20,24,.12) |

Never use `ink`, `paper-*`, `sage-*` or `brand-*` in redesigned UI. Never use purple, gradients or emoji.
Utility `eq-bars` animates three child `<span>` bars and stops under `prefers-reduced-motion`.

Fonts already load through `@nuxt/fonts`: `font-sans` (IBM Plex Sans Thai) for UI, `font-reading` (Sarabun)
for Thai paragraphs. Arabic keeps the user's font from settings (`QuranWord` / `VerseText` components,
`useQuranFont`); Amiri Quran in the specs is a stand-in only, never used. Surah names use the SurahNameV4 glyph
with the Arabic name in `sr-only`, never a visible plain-text fallback. Any other plain Arabic string uses `font-arabic`
(KFGQPC Uthmanic Hafs, no Amiri fallback).

## Rules

- Tailwind utilities first; scoped CSS only where Tailwind can't express it.
- Comment business logic only, in plain English. No change-log comments.
- Reuse existing stores and composables (`recitationStore`, `readerSettingsStore`, `fontSettingsStore`,
  `libraryStore`, `quranStore`, `useTrack`, ...). This is a UI change: don't change API calls or data models.
- Keep behaviours the design doesn't show: `?play`, the auto-next countdown, the `last_read` cookie
  (read by quran-landing), analytics events, SSR links for crawlers, the PWA.
- Grouped tafsir: consecutive verses whose Mukhtasar `translation` text is identical form one group. Show each
  ayah's Arabic, then the explanation once with "คำอธิบายรวม อายะห์ 3–4".
- Touch targets ≥ 44px. Text contrast ≥ 4.5:1. Accessible names in Thai.
- Spellings: ซูเราะห์, อายะห์, ญุซ, มักกียะฮ์ / มะดะนียะฮ์, มุศฮัฟ, กำลังฟัง, หัวข้อเนื้อหา, อรรถาธิบาย.

## Routes

Existing routes stay: `/`, `/:id`, `/:id/:ayah`, `/page/:n`. New ones: `/search`, `/topics`, `/library`,
`/about` (landing). The home stays at `/` and keeps server-rendering a link to all 114 surahs.

## Verify

Dev server: `NUXT_QURAN_API_URL=https://api.quran.in.th npx nuxt dev --port 3100`. Check 390px mobile with
the chrome-devtools MCP, compare against `docs/redesign/design/*.dc.html` (inline styles are the spec), then
`npm run lint` and `npx nuxi typecheck` when touched files allow it.

## Product decisions (2026-12-10)

- **Player**: speeds 0.75–2 (no 0.5); repeat each ayah 1/2/3/5; loop off / current mushaf page's range / whole
  surah; follow-along toggle (default on); pause-between-ayahs and the full reciter picker stay as extra rows; the
  old collapse-after-4s behaviour is dropped; Thai explanation phase shows "คำอธิบาย · อายะห์ N".
- **Reader**: keeps infinite scroll by mushaf page; the design's prev/next page nav is the styled load link.
  Mobile toggle: สองภาษา = verse route `/:id/:ayah`, มุศฮัฟ = `/page/N`. Book, spread and hifz stay on the mushaf
  route. Grouped tafsir is computed over all loaded verses, only for the Mukhtasar source, from SSR-available data.
  A group has one action row that targets its first ayah, except copy, which copies the whole group. Footnotes and
  the source label stay (the Mukhtasar attribution line replaces the label only for that source).
- **No content yet**: topic card, topic tags, lessons, surah introduction, the topics page and full-text search
  results are hidden or shown as an honest "เร็ว ๆ นี้". Placeholder text from the specs never ships.
- **Settings**: Thai text size added; screen theme and study-layer toggles are skipped until those features exist.

## Settings vars

Set on `<html>` by `app/plugins/thai-scale.ts` from `readerSettingsStore` (cookie `thai-text-scale`, 1–5,
default 3). Pages are ISR-cached and shared, so the server always renders the default (3 / 17px) and the per-user
cookie never reaches the HTML or Pinia payload. A tiny inline head script reads the cookie and sets both vars
before first paint; the store adopts the cookie value on the client in `onNuxtReady` (same approach as
`fontSettingsStore`).

| Var | Value | Use |
|---|---|---|
| `--thai-scale` | `1`–`5` | The raw setting |
| `--thai-size` | `15px` / `16px` / `17px` / `18px` / `20px` | `font-size` of Sarabun paragraphs (Mukhtasar text, lessons, study body): `text-[length:var(--thai-size)]` |

The Arabic size keeps using `--reader-scale` (from `fontSettingsStore.fontScale`, 1–10).
`ReaderSettingsModal` takes the optional prop `player-settings` and emits `open-player-settings`; the row only
shows when the prop is set, so wire both once the player sheet exists.

## Acceptance: three devices

Every screen is checked at phone (390), tablet portrait (834×1194) and landscape (1194×834), and desktop
(1280×800 and 1728×1117). Tablet must not look like a stretched phone or a squeezed desktop; desktop must use the
width deliberately (multi-column lists, side panels), never a lone phone column in empty space.

## Arabic rendering (hard rule)

Ayah Arabic always goes through the existing font pipeline: `QuranVerseText` with QCF per-page glyph fonts
(`useQcfFont`, `fontSettingsStore`: King Fahd V2 default, V1, Tajweed V4) or the QPC Hafs / IndoPak text fonts.
End-of-ayah markers come from the font, never a hand-drawn ﴿n﴾ span. Bismillah and surah names use the existing
glyph components (`BismillahLine`, `SurahNameLine`, `useSurahNameGlyph`) where they exist.

## Tablet and desktop reading layout (step 7)

Breakpoints are CSS only (`desk` and `wide` custom variants in `main.css`, mirrored as `DESK_QUERY` / `WIDE_QUERY`
in `app/utils/panelWidth.ts`), so SSR and hydration render the same markup at every width.

| Layout | Query | Left | Study panel key |
|---|---|---|---|
| mobile | < 768 | none (unchanged) | bottom sheet |
| tablet | ≥ 768, not `desk` | ☰ drawer | `tab` 480 (360–620) |
| desktop medium | `desk`, < 1440 | 64px rail; expands as an overlay | `md` 520 (380–680) |
| desktop large | `wide` ≥ 1440 | open column, 264px | `lg` 560 (400–720) |

- **1024–1194 overlap**: `desk` = `(min-width: 1195px), (min-width: 1024px) and (hover: hover) and (pointer: fine)`.
  A touch tablet in landscape up to 1194px keeps the tablet layout (☰ drawer); a laptop or mouse-driven window from
  1024px gets the rail; anything wider than 1194px gets the rail whatever the pointer.
- **Rail expands as an overlay, not a push**, so opening it never reflows the 286-ayah column (scroll position and the
  `/2/255` pin stay put).
- The contents panel (`reading/contents/ContentsPanel.vue`) renders once and is placed by CSS: drawer, overlay or
  sticky column. It is a dialog (focus trap, scroll lock, Escape) only while opened as a drawer/overlay.
- The window stays the scroller: side panels are `sticky top-16` with their own line+dot scrollbar. The tablet and
  desktop header is exactly 64px (the page's scroll offsets assume ≤ 72px).
- From tablet up the สองภาษา / มุศฮัฟ toggle sits in the header; the column starts with the surah card.
- **Study panel** (`StudyPanelFrame.vue`, `useResizablePanel`): opens when `useState('study-key')` (`S:A`) is set and
  `studyMode` is on, from 768px. The width is a CSS var on the panel, painted once per frame while dragging and
  committed (ref + localStorage) on release. The reading column keeps ≥ 420px of text width (its padding is added on top); when even the minimum panel can't
  leave that (tablet portrait under ~820px) the panel floats over the text from the right instead of pushing.
  `study-key` is cleared when leaving the surah.
