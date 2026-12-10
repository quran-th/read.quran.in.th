import { onBeforeUnmount, ref, watch } from "vue";

const SAVE_DELAY = 400;

export const noteStorageKey = (verseKey: string) => `readquran.note.${verseKey}`;

function readNote(verseKey: string): string {
  try {
    return window.localStorage.getItem(noteStorageKey(verseKey)) ?? "";
  } catch {
    return "";
  }
}

function writeNote(verseKey: string, text: string): boolean {
  try {
    if (text.trim()) window.localStorage.setItem(noteStorageKey(verseKey), text);
    else window.localStorage.removeItem(noteStorageKey(verseKey));
    return true;
  } catch {
    // Private mode or a full quota: the note lasts only while the panel is open
    return false;
  }
}

/** A private note per ayah, kept in this browser only and never sent anywhere */
export function useStudyNote(verseKey: () => string | null) {
  const text = ref("");
  const saved = ref(true);
  const storageFailed = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { key: string; text: string } | null = null;

  function flush() {
    clearTimeout(timer);
    if (!pending) return;
    storageFailed.value = !writeNote(pending.key, pending.text);
    pending = null;
    saved.value = true;
  }

  // Save the outgoing ayah's note before loading the next one, so it never lands under the wrong key
  watch(
    verseKey,
    (key) => {
      flush();
      text.value = key && import.meta.client ? readNote(key) : "";
    },
    { immediate: true },
  );

  function update(value: string) {
    text.value = value;
    const key = verseKey();
    if (!key) return;
    pending = { key, text: value };
    saved.value = false;
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY);
  }

  function clear() {
    const key = verseKey();
    text.value = "";
    if (!key) return;
    pending = { key, text: "" };
    flush();
  }

  onBeforeUnmount(flush);

  return { text, saved, storageFailed, update, clear };
}
