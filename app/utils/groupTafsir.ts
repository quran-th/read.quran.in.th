const normalise = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Runs of consecutive items whose text is identical once whitespace is normalised.
 * Al-Mukhtasar repeats one explanation under every ayah it covers (e.g. 2:3–4);
 * grouping lets the reader show it once. Blank text never joins a group.
 */
export function groupConsecutiveIdentical<T>(items: readonly T[], key: (item: T) => string): T[][] {
  const groups: T[][] = [];
  let lastText = "";
  for (const item of items) {
    const text = normalise(key(item) ?? "");
    const current = groups[groups.length - 1];
    if (current && text && text === lastText) current.push(item);
    else groups.push([item]);
    lastText = text;
  }
  return groups;
}
