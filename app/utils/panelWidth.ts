// Must match the `desk` and `wide` variants in assets/css/main.css
export const TABLET_QUERY = "(min-width: 768px)";
export const DESK_QUERY = "(min-width: 1195px), (min-width: 1024px) and (hover: hover) and (pointer: fine)";
export const WIDE_QUERY = "(min-width: 1440px)";

export type PanelLayout = "lg" | "md" | "tab";

export const STUDY_PANEL_LAYOUTS: Record<PanelLayout, { initial: number; min: number; max: number }> = {
  lg: { initial: 560, min: 400, max: 720 },
  md: { initial: 520, min: 380, max: 680 },
  tab: { initial: 480, min: 360, max: 620 },
};

/** Width the left contents column takes in each layout: open panel, icon rail, none */
export const LEFT_COLUMN_WIDTH: Record<PanelLayout, number> = { lg: 264, md: 64, tab: 0 };

/** Side padding of the reading column (ReaderShell: md:px-5, desk:px-8) */
export const READING_PADDING: Record<PanelLayout, number> = { lg: 64, md: 64, tab: 40 };

/** The reading column's text never gets narrower than this beside the panel */
export const MIN_READING_WIDTH = 420;

export const STUDY_WIDTH_KEY_PREFIX = "readquran.studyPanelWidth.";

export function layoutFor(wide: boolean, desk: boolean): PanelLayout {
  return wide ? "lg" : desk ? "md" : "tab";
}

/**
 * The panel's range at this window width. When even the minimum panel would squeeze the reading
 * column below MIN_READING_WIDTH (narrow tablet portrait), the panel floats over the text instead.
 */
export function panelBounds(layout: PanelLayout, viewportWidth: number) {
  const { min, max } = STUDY_PANEL_LAYOUTS[layout];
  const room = viewportWidth - LEFT_COLUMN_WIDTH[layout] - READING_PADDING[layout] - MIN_READING_WIDTH;
  if (room < min) return { min, max: Math.max(min, Math.min(max, viewportWidth - 48)), overlay: true };
  return { min, max: Math.min(max, room), overlay: false };
}

export function clampWidth(width: number, min: number, max: number): number {
  return Math.round(Math.min(max, Math.max(min, width)));
}

/** A saved width, if it is a whole number inside the layout's range */
export function parseStoredWidth(raw: string | null, layout: PanelLayout): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  const { min, max } = STUDY_PANEL_LAYOUTS[layout];
  return value >= min && value <= max ? value : null;
}
