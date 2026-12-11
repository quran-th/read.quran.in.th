import { useReaderSettingsStore } from "~/stores/readerSettingsStore";

// Runs before first paint so a saved size does not flash the default; the shared ISR HTML never carries it
const APPLY_SAVED_SCALE = `try{var m=document.cookie.match(/(?:^|; )thai-text-scale=(\\d)/);if(m){var n=+m[1];if(n>=1&&n<=5){var s=document.documentElement.style;s.setProperty("--thai-scale",n);s.setProperty("--thai-size",[15,16,17,18,20][n-1]+"px")}}}catch(e){}`;

export default defineNuxtPlugin(() => {
  const readerSettings = useReaderSettingsStore();
  useHead({ script: [{ innerHTML: APPLY_SAVED_SCALE, tagPosition: "head" }] });

  if (import.meta.server) {
    useHead({ htmlAttrs: { style: `--thai-scale:${readerSettings.thaiTextScale};--thai-size:${readerSettings.thaiTextPx}px` } });
    return;
  }

  // Not immediate and not a head entry: hydration keeps the size the script applied, and only a later change (the store adopting the cookie, the settings slider) writes the variables
  watch(
    () => readerSettings.thaiTextScale,
    () => {
      const style = document.documentElement.style;
      style.setProperty("--thai-scale", String(readerSettings.thaiTextScale));
      style.setProperty("--thai-size", `${readerSettings.thaiTextPx}px`);
    },
  );
});
