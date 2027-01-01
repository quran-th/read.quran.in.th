import { THEME_COOKIE, useReaderSettingsStore, type ThemePreference } from "~/stores/readerSettingsStore";

// The system bars take the colour of the page under them: --color-canvas light and dark, --color-paper-surround
const LIGHT_BAR = "#faf9f6";
const DARK_BAR = "#1e2127";
const PAPER_BAR = "#e9e4da";

// Runs before first paint so an explicit light/dark choice does not flash the system theme. The shared ISR HTML
// never carries the choice, and data-theme stays out of useHead so hydration never touches it. iOS expires
// cookies written by script after 7 days, so the localStorage copy keeps the choice past that
const APPLY_SAVED_THEME = `try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)/),t=m?m[1]:localStorage.getItem("${THEME_COOKIE}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
// Nuxt orders inline head scripts ahead of meta tags, so the browser bar colour is matched from the top of <body>
const APPLY_SAVED_BAR = `try{var t=document.documentElement.getAttribute("data-theme");if(t&&location.pathname.indexOf("/page/")!==0){var c=t==="dark"?"${DARK_BAR}":"${LIGHT_BAR}";document.querySelectorAll('meta[name="theme-color"]').forEach(function(e){e.setAttribute("content",c)})}}catch(e){}`;

export default defineNuxtPlugin(() => {
  const readerSettings = useReaderSettingsStore();
  const route = useRoute();

  // The store only reads the cookie once Nuxt is ready, so until then the bar follows the data-theme the head
  // script applied; otherwise hydration would set the bar back to the system colour and flash it
  const appliedTheme = import.meta.client ? document.documentElement.getAttribute("data-theme") : null;
  const preference = ref<ThemePreference>(appliedTheme === "light" || appliedTheme === "dark" ? appliedTheme : "system");

  // The mushaf page is always paper, so its browser bar is too
  const barColors = computed(() => {
    if (route.path.startsWith("/page/")) return { light: PAPER_BAR, dark: PAPER_BAR };
    if (preference.value === "light") return { light: LIGHT_BAR, dark: LIGHT_BAR };
    if (preference.value === "dark") return { light: DARK_BAR, dark: DARK_BAR };
    return { light: LIGHT_BAR, dark: DARK_BAR };
  });

  useHead({
    meta: [
      { name: "theme-color", media: "(prefers-color-scheme: light)", content: computed(() => barColors.value.light) },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: computed(() => barColors.value.dark) },
    ],
    script: [
      { innerHTML: APPLY_SAVED_THEME, tagPosition: "head" },
      { innerHTML: APPLY_SAVED_BAR, tagPosition: "bodyOpen" },
    ],
  });

  if (import.meta.server) return;

  watch(
    () => readerSettings.themePreference,
    (pref) => {
      preference.value = pref;
      const root = document.documentElement;
      const next = pref === "system" ? null : pref;
      if (root.getAttribute("data-theme") === next) return;
      const apply = () => {
        if (next) root.setAttribute("data-theme", next);
        else root.removeAttribute("data-theme");
      };
      // The browser cross-fades the whole page between themes where it can
      if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) apply();
      else document.startViewTransition(apply);
    },
  );
});
