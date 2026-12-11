/** quran-api path for per-surah ayah topic ranges; moving to "/ayah-topics" once that route is live */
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
  noteTh: string;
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
        noteTh: res.note?.th ?? "",
        topics: topics.map(({ from, to, th, status }) => ({ from, to, th, status })),
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  });
}
