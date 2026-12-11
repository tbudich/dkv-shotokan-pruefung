/**
 * Normalizes text for search matching: case-insensitive, and hyphens count as
 * spaces — so "mae geri" finds "Mae-Geri" and "kanku-dai" finds "Kanku Dai".
 */
export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\-‐-―]+/g, ' ')
    .trim()
}
