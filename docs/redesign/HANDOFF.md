# read.quran.in.th — Redesign handoff for Claude Code

Design canvas (source of truth): https://claude.ai/artifact/1zmpq2mgtBUsMHwEtXjie7
Snapshot of the design files: `design/` (taken 2026-12-10, canvas version 1796916464-3430)
Live site this redesigns: read.quran.in.th v1.48.1. See `claude/READ_APP_CONTEXT.md` in the Quran.in.th project.

## How to use this package

1. Copy this folder into the repo, e.g. `docs/redesign/`.
2. In Claude Code, start with a prompt like:

   > Read docs/redesign/HANDOFF.md and the files in docs/redesign/design/. Implement the redesign in our existing stack, screen by screen, in the order in "Build order". Reuse our current data, audio and settings logic; this is a UI/UX change. Treat each `*.dc.html` file as a visual spec (exact colors, spacing, type), not as code to copy. Ask before changing data models or routes.

3. Open any `design/*.dc.html` file in a browser to see a screen. They are self-contained, apart from Google Fonts and a `support.js` runtime that only the canvas has. If a file renders blank, read its markup: every style is inline.
4. Items marked **[content]** need real data or review before launch. They are placeholders in the design.

## Files → screens

| File | Screen | Frame |
|---|---|---|
| `Main.dc.html` | 1 · Home (หน้าแรก) | mobile 390 |
| `Search.dc.html` | 2 · Search results (ค้นหา) | mobile 390 |
| `SurahPicker.dc.html` | 2b · Go to (ไปที่): surah / ayah / juz / page | mobile 390 |
| `Reader.dc.html` | 3 · Reading page, bilingual (สองภาษา) + mushaf (มุศฮัฟ) toggle | mobile 390 |
| `Study.dc.html` | 4 · Ayah study sheet (ศึกษา) | mobile 390 |
| `Themes.dc.html` | 5 · Content topics (หัวข้อเนื้อหา) | mobile 390 |
| `Settings.dc.html` | 6 · Reading settings (ตั้งค่าการอ่าน) | mobile 390 |
| `Desktop.dc.html` | 7 · Desktop large (≥1440): left panel open | fluid |
| `DesktopMedium.dc.html` | 7c · Desktop medium (1024–1439): left panel folded to rail | 1280 |
| `Tablet.dc.html` | 7b · Tablet landscape: no left panel, ☰ drawer | 1194 |
| `Player.dc.html` | 8 · Neon audio player: all states + player settings sheet | mobile 390 |
| `Landing.dc.html` | 10 · Landing page | fluid |
| `canvas.json` | Board layout + sticky notes (incl. the bottom-menu rule) | — |

## Design tokens

```css
:root {
  /* surfaces */
  --bg: #FFFFFF;
  --surface: #F7F7F8;        /* soft cards: continue-reading, lessons, study sections */
  --surface-2: #F4F4F5;      /* segmented-control track, tag pills, inputs */
  --surface-panel: #FCFCFC;  /* desktop study panel */
  --border: #E4E4E7;
  --divider: #F2F2F3;        /* list hairlines */
  /* text */
  --ink: #111418;            /* text, primary buttons, player background */
  --text-2: #3F3F46;         /* body text on white */
  --muted: #6B6B70;          /* meta, captions */
  --muted-2: #8E8E93;        /* inactive nav */
  --on-dark-muted: #A1A1A6;
  /* accent (use sparingly) */
  --emerald: #0A7D5A;        /* ayah/surah numbers, ﴿﴾ markers, progress, "กำลังฟัง" */
  --emerald-tint: #E8F5EF;
  --playing-bg: #F3FAF6;     /* card of the ayah being recited */
  --playing-ring: #D5EBDF;
  --neon: #3DFF8B;           /* ONLY on the dark player: play button, equalizer, current ayah */
  --neon-glow: rgba(61,255,139,.45);
}
```

Fonts (Google Fonts):
- UI: **IBM Plex Sans Thai** 400/500/600/700
- Thai paragraphs (Mukhtasar text, lessons, study panel body): **Sarabun** 400/500/600, 16–17px, line-height 1.75
- Arabic: **Amiri Quran**, line-height ≥ 2. Production should keep the site's King Fahd / QPC fonts from settings; Amiri is a stand-in.

Rules:
- No gradients, tinted promo cards, colored category tiles or emoji. Depth comes from soft grey cards, segmented controls and hairlines.
- Purple is not allowed anywhere.
- Logo: the quran.in.th navbar mark, two overlapping squares (one rotated 45°) filled with `--ink`:
  `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14"/><rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)"/></svg>`
- Touch targets ≥ 44px. Text contrast ≥ 4.5:1.

## Components

- **Segmented control**: track `--surface-2`, radius 12, padding 4. Selected option: white pill, radius 9, shadow `0 1px 3px rgba(17,20,24,.12)`, weight 600. Unselected: `--muted`. Used for home browse tabs (ซูเราะห์ · ญุซ · หน้า · หัวข้อเนื้อหา), bilingual/mushaf toggle, go-to tabs, study tabs, script style in settings.
- **Surah number badge**: octagon outline, two 23×23 rounded squares (rx 4), one rotated 45°, stroke `--emerald` 1.4, number in emerald 13/600. See `Main.dc.html`.
- **Ayah number pill**: outlined pill (border `--border`, ink text) with the key `2:2`. Desktop has no fill. Mobile uses the emerald tint.
- **Ayah block**: number pill → Arabic (RTL, right-aligned, ﴿n﴾ marker in emerald) → Mukhtasar text in Sarabun → attribution "— ตัฟซีร อัล-มุคตะศ็อร (อธิบายความหมายสรุป)" → topic tags (grey pills `#ทางนำ`) → actions.
- **Ayah actions**: "ศึกษา" (outline pill, ink), then icon buttons: ฟัง, คั่น, คัดลอก, แชร์, รายงาน. Always show plain "ศึกษา" with no layer count.
- **Grouped tafsir**: when one Mukhtasar entry covers several ayahs (e.g. 2:3–4), show each ayah's Arabic, then the explanation **once** with "คำอธิบายรวม อายะห์ 3–4". The live site repeats it under each ayah.
- **Long text**: mobile clamps long tafsir with "อ่านเพิ่ม". Desktop and tablet show it in full.
- **Bottom menu (mobile)**: 4 tabs: อ่าน, ค้นหา, หัวข้อเนื้อหา, คลังของฉัน. Active tab: ink + grey pill behind the icon. See the rule below.

## Audio player (neon), `Player.dc.html`

- Dark bar (`--ink`, radius 14) floating above content.
- **Playing**: animated 3-bar equalizer in neon. Title "อัล-บะเกาะเราะฮ์" with the Thai meaning "วัวตัวหนึ่ง" in grey. Second line: **อายะห์ 2** in neon · reciter (มิชารี อัล-อะฟาซี). Neon play/pause button with glow. Thin neon progress line.
- **Paused**: equalizer grey and flat, progress grey, white play button. Same text as playing (no "หยุดชั่วคราว" label).
- **Reading-page variant**: prev / play / next / settings, plus a row with times and progress.
- No speed button on the bar. A **settings button** opens the player settings sheet:
  - ผู้อ่าน (reciter)
  - ความเร็ว 0.75× / 1× / 1.25× / 1.5× / 2×
  - ทวนแต่ละอายะห์ (repeat each ayah): ไม่ทวน / 2 / 3 / 5
  - เล่นวน (loop): ไม่วน / current range (e.g. 1–5) / whole surah
  - Toggle: เสียงอ่านคำอธิบายภาษาไทย (Thai explanation audio after each ayah)
  - Toggle: เลื่อนหน้าตามเสียงอ่าน (follow along)
- Respect `prefers-reduced-motion` (stop the equalizer animation).

## Navigation rules

**Bottom menu (mobile only)** appears where the user is choosing where to go:
- Show on: Home, Go to (ไปที่), Search results (hide while the keyboard is open), Topics, My Library.
- Hide on: the reading page (bilingual, mushaf, memorization), where the player uses the bottom; the study sheet; settings; all bottom sheets; tablet and desktop.
- Re-tapping the active tab scrolls back to the top.

**Go to (ไปที่)** opens from the reading page's surah title ("2 · อัล-บะเกาะเราะฮ์ ▾"). It has:
- a search box that accepts names and `2:255`
- surah + ayah number boxes, with the ayah range for the chosen surah
- a "อ่านต่อ" (continue reading) / bookmark / frequent shortcut row
- ซูเราะห์ / ญุซ (grid of 30) / หน้า (1–604) tabs

## Responsive reading layout

| Breakpoint | Left panel (contents + topic map) | Study panel (right) |
|---|---|---|
| < 768 mobile | none; header + bottom sheets | bottom sheet (`Study.dc.html`) |
| tablet landscape (~1024–1194) | none; ☰ opens a drawer. Topic card has ‹ › to step between passages | 480 default, 360–620 |
| 1024–1439 desktop medium | **auto-folded** to a 64px icon rail (expand, current surah, list, topics, bookmarks) | 520 default, 380–680 |
| ≥ 1440 desktop large | open, 240–280px | 560 default, 400–720 |

**Resizable study panel** (7, 7b, 7c):
- A 16px grip on the panel's left edge (4×44 bar, grey; emerald on hover, focus or drag). Pointer drag left = wider. Works with touch.
- Keyboard: ←/→ change the width by 16px; Home/End jump to min/max. Double-click resets to the default. The grip uses `role="separator"` with aria-valuenow/min/max.
- The width is saved to localStorage per layout:
  - `readquran.studyPanelWidth.lg`
  - `readquran.studyPanelWidth.md`
  - `readquran.studyPanelWidth.tab`
- Saved values are validated against the min/max range. Every storage call is wrapped in try/catch, falling back to the default.
- The reading column keeps a minimum of about 420px, so it never wraps under the panel.

## Study layers (ศึกษา)

Tab order follows the Focus Mode research doc (`research/FOCUS_MODE_RESEARCH.md`):
1. **อรรถาธิบาย**: Mukhtasar summary + "บทเรียนจากอายะห์" (lessons). Other tafsir sources are a selector. Ibn Kathir (abridged) is marked "เร็ว ๆ นี้" (coming soon). **[content]**
2. **เกี่ยวข้อง**: ayahs that explain this one (prophetic or tafsir-based), kept visibly separate from "ถ้อยคำคล้ายกัน" (similar wording, which does not claim the ayahs explain each other).
3. **อัสบาบุนนุซูล**: only graded, accepted reports, each showing who graded it. **Honest empty state**: "ไม่มีรายงานที่ถูกต้องว่าอายะห์นี้ประทานลงเพราะเหตุการณ์เฉพาะ".
4. **หัวข้อเนื้อหา**: passage title (e.g. 2:1–5 "คุณลักษณะของผู้ยำเกรง") plus topic tags. Topic names are drafts from QUL and need scholar review. **[content]**
5. **บันทึก**: private note, stored on the device only.

Every card shows its source, plus "ทำไมเชื่อได้" (why this is trustworthy) and "รายงานปัญหา" (report a problem). Publish only approved content from contribute.quran.in.th, as `focus/{surah}.json`.

## Copy and spelling

- Use the site's existing spellings: ซูเราะห์, อายะห์, ญุซ, มักกียะฮ์ / มะดะนียะฮ์, มุศฮัฟ.
- Tab and label renames already agreed:
  - "ธีม" → **หัวข้อเนื้อหา** (keep "ธีมหน้าจอ" only for the colour theme)
  - "ตัฟซีร" tab → **อรรถาธิบาย**
  - "กำลังเล่น" → **กำลังฟัง**
  - reading settings icon "Aa" → **กก**
  - desktop hint → "ข้อมูลบริบทอยู่ในช่องทางขวา →"

## Build order

1. Tokens and fonts, logo, segmented control, octagon badge, buttons and pills.
2. Neon player and its settings sheet, wired to the existing audio engine.
3. Reading page (mobile): header → surah card → topic card → ayah blocks (grouped tafsir) → lessons → page navigation.
4. Home + bottom menu + Go to.
5. Search results.
6. Settings (keep the current script and font options).
7. Desktop large/medium + tablet layouts, the resizable panel, and the rail.
8. Study sheet/panel and topics, behind a feature flag until content is approved.
9. Landing page.

## Placeholders to replace **[content]**

- Mukhtasar "lessons" items: `[บทเรียนข้อ 1 …]`
- Next passage titles: `[หัวข้อเนื้อหาช่วงถัดไป]`
- Reviewer name: `[คณะผู้ตรวจ]`
- Landing 38:29 Thai text is the research-doc draft. Use the app's own translation.
- Landing presents the study features as available. Label them "เร็ว ๆ นี้" if they launch later.
