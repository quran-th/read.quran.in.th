const SHOW_MS = 2500;

/** The reader's header opens on the site name, then slides to the surah: once per visit, not on every surah */
export function useBrandIntro() {
  const played = useState("reader-brand-intro-played", () => false);
  const showBrand = ref(!played.value);
  let timer: ReturnType<typeof setTimeout> | undefined;

  onMounted(() => {
    if (!showBrand.value) return;
    timer = setTimeout(() => {
      showBrand.value = false;
      played.value = true;
    }, SHOW_MS);
  });
  onBeforeUnmount(() => clearTimeout(timer));

  return showBrand;
}
