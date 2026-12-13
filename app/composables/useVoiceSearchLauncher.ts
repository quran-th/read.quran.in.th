/**
 * Opens the voice-search screen from a mic tap. The screen (and its recorder code) is mounted closed once the
 * page is idle, so the tap can call its start() directly and the mic starts inside that gesture, which iOS
 * requires. A tap that beats the load just opens the screen, which then asks for one more tap.
 *
 * `ready`: when to load it (default: as soon as the page is idle).
 */
export function useVoiceSearchLauncher(ready?: Ref<boolean>) {
  const enabled = useRuntimeConfig().public.verseFinder !== false;
  const mounted = ref(false);
  const open = ref(false);
  const screen = ref<{ start: () => void } | null>(null);

  function prefetch() {
    if (!enabled || mounted.value) return;
    const mount = () => { mounted.value = true; };
    if ("requestIdleCallback" in window) requestIdleCallback(mount, { timeout: 2000 });
    else setTimeout(mount, 800);
  }

  onMounted(() => {
    if (!ready) prefetch();
    else watch(ready, (value) => { if (value) prefetch(); }, { immediate: true });
  });

  function launch() {
    if (!enabled) return;
    mounted.value = true;
    if (screen.value) screen.value.start();
    else open.value = true;
  }

  return { enabled, mounted, open, screen, launch };
}
