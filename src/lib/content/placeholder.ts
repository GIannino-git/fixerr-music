/**
 * Unverified copy is written in [square brackets] (see docs/CONTENT_STYLE_GUIDE.md).
 * Such text must never be shown to visitors: callers hide the block or show a neutral line.
 */
export function isPlaceholderText(value: string | null | undefined): boolean {
  if (!value) return true;
  return /\[[^\]]*\]/.test(value);
}

/** The text if it is real, approved copy; otherwise an empty string. */
export function publicText(value: string | null | undefined): string {
  return isPlaceholderText(value) ? "" : value!.trim();
}
