const RECENT_KEY = "search:recent:v1";
const RECENT_MAX = 8;

// One list for the /search page and the search overlay, so a term remembered in one shows in the other
const recentSearches = ref<string[]>([]);
let loaded = false;

function writeRecent(list: string[]) {
  recentSearches.value = list;
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Private mode or a full quota: the list lasts for this visit
  }
}

export function useRecentSearches() {
  onMounted(() => {
    if (loaded) return;
    loaded = true;
    try {
      const list = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
      if (Array.isArray(list)) recentSearches.value = list.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX);
    } catch {
      recentSearches.value = [];
    }
  });

  function remember(term: string) {
    if (!term) return;
    writeRecent([term, ...recentSearches.value.filter((t) => t !== term)].slice(0, RECENT_MAX));
  }

  return { recentSearches: readonly(recentSearches), remember, clearRecent: () => writeRecent([]) };
}
