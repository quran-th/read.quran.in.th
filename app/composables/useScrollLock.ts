// Shared by every overlay: a sheet opening over another must not unlock the page when it closes first
let locks = 0;
let previousOverflow = "";

export function useScrollLock(active: Ref<boolean>) {
  let held = false;

  function acquire() {
    if (held || !import.meta.client) return;
    held = true;
    if (locks++ === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
  }

  function release() {
    if (!held) return;
    held = false;
    if (--locks === 0) document.body.style.overflow = previousOverflow;
  }

  watch(active, (on) => (on ? acquire() : release()), { immediate: true });
  onBeforeUnmount(release);
}
