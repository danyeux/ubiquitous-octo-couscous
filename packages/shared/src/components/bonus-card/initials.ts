/**
 * Produces a 1–2 character display string for a logo fallback chip.
 * - Multi-word names → first letter of the first two words
 * - Single-word names → first two characters
 * - Empty / whitespace → '?'
 */
export function getBusinessInitials(name: string | null | undefined): string {
  if (!name) return '?';
  const trimmed = name.trim();
  if (!trimmed) return '?';

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0]!.charAt(0) + words[1]!.charAt(0)).toUpperCase();
  }
  return words[0]!.slice(0, 2).toUpperCase();
}
