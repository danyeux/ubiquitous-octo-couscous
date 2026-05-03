export function parsePageParam(value: string | undefined, fallback = 1) {
  if (!value) return fallback;

  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return fallback;

  return page;
}

export function sanitizeSearchTerm(value: string, maxLength = 100) {
  return value
    .slice(0, maxLength)
    .replace(/[^a-zA-Z0-9@._+\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeLikePattern(value: string) {
  return value.replace(/[%_\\]/g, '\\$&');
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
