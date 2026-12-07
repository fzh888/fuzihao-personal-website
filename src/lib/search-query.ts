export const MAX_SEARCH_QUERY_LENGTH = 100;

/**
 * Normalize a user-entered search term before it is placed inside a
 * PostgREST `or` filter. Punctuation used by the filter grammar is removed.
 */
export function normalizeSearchQuery(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFKC')
    .trim()
    .slice(0, MAX_SEARCH_QUERY_LENGTH)
    .replace(/[%_\\,"()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchLikePattern(value: string): string {
  const query = normalizeSearchQuery(value);
  return query ? `%${query}%` : '';
}
