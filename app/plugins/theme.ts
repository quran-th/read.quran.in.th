import { THEME_COOKIE, useReaderSettingsStore } from "~/stores/readerSettingsStore";

const LIGHT_BAR = "#3d3d3d";
const DARK_BAR = "#1e2127";

// Runs before first paint so an explicit light/dark choice does not flash the system theme. The shared ISR HTML
// never carries the choice, and data-theme stays out of useHead so hydration never touches it
const APPLY_SAVED_THEME = `try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)/);if(m)document.documentElement.setAttribute("data-theme",m[1])}catch(e){}`;
// Nuxt orders inline head scripts ahead of meta tags, so the browser bar colour is matched from the top of <body>
const APPLY_SAVED_BAR = `try{var t=document.documentElement.getAttribute("data-theme");if(t){var c=t==="dark"&&location.pathname.indexOf("/page/")!==0?"${DARK_BAR}":"${LIGHT_BAR}";document.querySelectorAll('meta[name="theme-color"]').forEach(function(e){e.setAttribute("content",c)})}}catch(e){}`;

export default defineNuxtPlugin(() => {
  const readerSettings = useReaderSettingsStore();
  const route = useRoute();

  // The mushaf page is always light, so its browser bar is too
  const barColors = computed(() => {
    if (route.path.startsWith("/page/")) return { light: LIGHT_BAR, dark: LIGHT_BAR };
    if (readerSettings.themePreference === "light") return { light: LIGHT_BAR, dark: LIGHT_BAR };
    if (readerSettings.themePreference === "dark") return { light: DARK_BAR, dark: DARK_BAR };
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
      if (pref === "system") document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", pref);
    },
  );
});
