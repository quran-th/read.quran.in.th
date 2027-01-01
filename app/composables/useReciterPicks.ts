import { storeToRefs } from "pinia";
import { feature } from "~/composables/useTrack";
import { useRecitationStore } from "~/stores/recitationStore";
import type { Reciter } from "~/types/recitation";

const PICKS_KEY = "reciter-picks";
const RECENT_KEY = "reciter-recent";
const QUICK_LIMIT = 8;

// Well-known voices, hand-picked: no listening counts exist per reciter. They cover every style
// (normal, melodic, slow), so a new reader sees that the styles exist
const STARTER_IDS = [7, 12, 3, 1288, 1133, 1];

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the choice just isn't remembered
  }
}

/** Which reciters this reader picks, kept on this device only */
export function useReciterPicks() {
  const recitation = useRecitationStore();
  const { reciterId, reciters } = storeToRefs(recitation);

  // Shared: the picker opens inside the settings, and a pick in one must reach the other before it writes
  const pickCounts = useState<Record<number, number>>("reciter-pick-counts", () => ({}));
  const recentIds = useState<number[]>("reciter-recent", () => []);

  // Read before the first render, not on mount: the quick chips animate when they reorder, and would shuffle on every
  // opening. Only the settings use this, and they never render on the server, so there is nothing to hydrate
  if (import.meta.client) {
    pickCounts.value = read(PICKS_KEY, {});
    const recent = read<unknown>(RECENT_KEY, []);
    recentIds.value = Array.isArray(recent) ? recent : [];
  }

  /** Reciters to switch to in one tap: latest first, then most picked, then the starters. Never the active one */
  const quickReciters = computed<Reciter[]>(() => {
    const mostPicked = Object.keys(pickCounts.value)
      .map(Number)
      .sort((a, b) => pickCounts.value[b]! - pickCounts.value[a]!);
    return [...new Set([...recentIds.value, ...mostPicked, ...STARTER_IDS])]
      .filter((id) => id !== reciterId.value)
      .flatMap((id) => reciters.value.find((r) => r.id === id) ?? [])
      .slice(0, QUICK_LIMIT);
  });

  function pickReciter(id: number) {
    const previous = reciterId.value;
    if (id !== previous) {
      pickCounts.value = { ...pickCounts.value, [id]: (pickCounts.value[id] ?? 0) + 1 };
      write(PICKS_KEY, pickCounts.value);
      // The one being left counts as history too, so it is the first chip to go back to
      recentIds.value = [...new Set([id, previous, ...recentIds.value])].slice(0, QUICK_LIMIT + 1);
      write(RECENT_KEY, recentIds.value);
    }
    recitation.setReciter(id);
    feature("reciter_change");
  }

  return { pickCounts, quickReciters, pickReciter };
}
