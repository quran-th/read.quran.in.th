import type { RouteLocationRaw } from "vue-router";
import { bookmarkColor, bookmarkHex, type Bookmark, type BookmarkIcon, type RecentEntry } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";

export type LibraryBadge = { kind: "ayah"; key: string } | { kind: "number"; n: number } | { kind: "page"; n: number };

export interface LibraryRow {
  key: string;
  title: string;
  detail: string;
  to: RouteLocationRaw;
  badge: LibraryBadge;
}

export interface BookmarkRow extends LibraryRow {
  hex: string;
  icon?: BookmarkIcon;
}

/** How bookmarks and recent reads read as list rows, shared by the library and the Mushaf index */
export function useLibraryRows() {
  const quranStore = useQuranStore();

  function surahName(id?: number) {
    const name = id ? quranStore.surahs.find((s) => s.id === id)?.name_thai : undefined;
    return name ? `ซูเราะห์${name}` : `ซูเราะห์ที่ ${id}`;
  }

  function bookmarkRow(b: Bookmark): BookmarkRow {
    const style = { hex: bookmarkHex(bookmarkColor(b)), icon: b.icon };
    if (b.kind === "ayah") {
      return { ...style, key: b.key, title: `${surahName(b.surah)} อายะห์ ${b.ayah}`, detail: `หน้า ${b.page}`, to: `/${b.surah}/${b.ayah}`, badge: { kind: "ayah", key: `${b.surah}:${b.ayah}` } };
    }
    if (b.mode === "book" && b.surah && b.ayah) {
      const isPage = b.key.startsWith("p:");
      return {
        ...style,
        key: b.key,
        title: isPage ? `หน้า ${b.page}` : `${surahName(b.surah)} อายะห์ ${b.ayah}`,
        detail: isPage ? `สองภาษา · ${surahName(b.surah)} อายะห์ ${b.ayah}` : `สองภาษา · หน้า ${b.page}`,
        to: { path: `/page/${b.page}`, query: { mode: "book", ayah: `${b.surah}:${b.ayah}` } },
        badge: isPage ? { kind: "page", n: b.page } : { kind: "ayah", key: `${b.surah}:${b.ayah}` },
      };
    }
    const pinned = b.pinned && b.surah && b.ayah ? ` · ${surahName(b.surah)} อายะห์ ${b.ayah}` : "";
    return { ...style, key: b.key, title: `หน้า ${b.page}`, detail: `มุศฮัฟ${pinned}`, to: `/page/${b.page}`, badge: { kind: "page", n: b.page } };
  }

  function recentRow(r: RecentEntry): LibraryRow {
    const when = relativeThai(r.at);
    if (r.kind === "page") {
      return { key: r.key, title: `หน้า ${r.page}`, detail: `${r.mode === "book" ? "สองภาษา" : "มุศฮัฟ"} · ${when}`, to: { path: r.path, query: r.query }, badge: { kind: "page", n: r.page ?? 0 } };
    }
    return { key: r.key, title: surahName(r.surah), detail: `${r.ayah ? `อายะห์ ${r.ayah} · ` : ""}${when}`, to: r.path, badge: { kind: "number", n: r.surah ?? 0 } };
  }

  return { surahName, bookmarkRow, recentRow };
}
