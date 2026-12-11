/** quran-api path for ayah topic ranges: all topics, or one surah's with "/:surah" */
export const AYAH_TOPICS_PATH = "/ayah-topics";

// Topics are an extra: a slow API must never hold back the verses or the ISR render
const TOPICS_TIMEOUT_MS = 1500;

export interface AyahTopic {
  from: number;
  to: number;
  th: string;
  /** "ai-draft" titles are machine-written and unreviewed; "reviewed" ones were checked by a person */
  status: string;
}

export interface AyahTopicsData {
  source: { publisher: string; url: string };
  topics: AyahTopic[];
}

interface AyahTopicsResponse {
  source?: { publisher?: string; url?: string };
  note?: { th?: string };
  themes?: { from: number; to: number; th: string; status: string }[];
}

/** Starts the fetch without awaiting it, so callers can run it alongside the verse requests */
export function useAyahTopics(surahId: number) {
  const apiFetch = useQuranApiFetch();
  return useAsyncData<AyahTopicsData | null>(`ayah-topics-${surahId}`, async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const res = await Promise.race([
        apiFetch<AyahTopicsResponse>(`${AYAH_TOPICS_PATH}/${surahId}`),
        new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), TOPICS_TIMEOUT_MS); }),
      ]);
      const topics = res?.themes?.filter((t) => t.th && t.from > 0 && t.to >= t.from);
      if (!res || !topics?.length) return null;
      // Only what the reader renders goes into the SSR payload
      return {
        source: { publisher: res.source?.publisher ?? "", url: res.source?.url ?? "" },
        topics: topics.map(({ from, to, th, status }) => ({ from, to, th, status })),
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  });
}

/** One surah's topics in the topic index; `en` is kept only for the filter */
export interface TopicIndexGroup {
  surah: number;
  topics: { from: number; to: number; th: string; en: string }[];
}

export interface TopicIndexData {
  source: { publisher: string; url: string };
  groups: TopicIndexGroup[];
}

interface TopicIndexResponse extends AyahTopicsResponse {
  themes?: { surah: number; from: number; to: number; th: string; en?: string; status: string }[];
}

// The full list is the whole /topics page, so it waits longer than the reader's headings
const INDEX_TIMEOUT_MS = 5000;

/**
 * All topics grouped by surah, kept in useState so the home tab and /topics share one copy
 * and switching tabs never refetches. `load` throws nothing; failures show in `status`.
 */
export function useTopicIndex() {
  const apiFetch = useQuranApiFetch();
  const index = useState<TopicIndexData | null>("topic-index", () => null);
  const status = useState<"idle" | "pending" | "success" | "error">("topic-index-status", () => "idle");

  async function load() {
    if (index.value || status.value === "pending") return;
    status.value = "pending";
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const res = await Promise.race([
        apiFetch<TopicIndexResponse>(AYAH_TOPICS_PATH),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), INDEX_TIMEOUT_MS); }),
      ]);
      const themes = (res.themes ?? [])
        .filter((t) => t.th && t.surah > 0 && t.from > 0 && t.to >= t.from)
        .sort((a, b) => a.surah - b.surah || a.from - b.from);
      if (!themes.length) throw new Error("empty");
      const groups: TopicIndexGroup[] = [];
      for (const { surah, from, to, th, en } of themes) {
        const last = groups.at(-1);
        const topic = { from, to, th, en: en ?? "" };
        if (last?.surah === surah) last.topics.push(topic);
        else groups.push({ surah, topics: [topic] });
      }
      index.value = {
        source: { publisher: res.source?.publisher ?? "", url: res.source?.url ?? "" },
        groups,
      };
      status.value = "success";
    } catch {
      status.value = "error";
    } finally {
      clearTimeout(timer);
    }
  }

  return { index, status, load };
}

/**
 * Topics for any surah, fetched on the client when a contents flyout or the phone drill-in asks for them.
 * One surah's list is small (a few KB) where the whole index is ~75 KB gzip, so each surah is fetched
 * alone and kept in useState: reopening a surah, or switching surahs and coming back, never refetches.
 */
export function useSurahTopics() {
  const apiFetch = useQuranApiFetch();
  const cache = useState<Record<number, AyahTopic[]>>("surah-topics", () => ({}));
  const status = useState<Record<number, "pending" | "error" | "done">>("surah-topics-status", () => ({}));

  async function load(surah: number) {
    if (cache.value[surah] || status.value[surah] === "pending") return;
    status.value = { ...status.value, [surah]: "pending" };
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const res = await Promise.race([
        apiFetch<AyahTopicsResponse>(`${AYAH_TOPICS_PATH}/${surah}`),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), INDEX_TIMEOUT_MS); }),
      ]);
      const topics = (res.themes ?? [])
        .filter((t) => t.th && t.from > 0 && t.to >= t.from)
        .map(({ from, to, th, status }) => ({ from, to, th, status }));
      cache.value = { ...cache.value, [surah]: topics };
      status.value = { ...status.value, [surah]: "done" };
    } catch {
      status.value = { ...status.value, [surah]: "error" };
    } finally {
      clearTimeout(timer);
    }
  }

  return { cache, status, load };
}
