export interface ArticleHeading {
  id: string;
  text: string;
  level: number;
}

export function markdownPlainText(value: string): string {
  return value
    .replace(/!\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyHeading(value: string): string {
  return (
    markdownPlainText(value)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .trim()
      .replace(/\s+/g, '-') || 'section'
  );
}

export function extractArticleHeadings(
  markdown: string | null | undefined,
  maxLevel = 4
): ArticleHeading[] {
  if (!markdown) return [];

  const headings: ArticleHeading[] = [];
  const occurrences = new Map<string, number>();
  let inFence = false;

  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{1,6})\s+(.+?)\s*#*$/.exec(trimmed);
    if (!match) continue;

    const level = match[1].length;
    if (level > maxLevel) continue;
    const text = markdownPlainText(match[2]);
    if (!text) continue;

    const base = slugifyHeading(text);
    const occurrence = occurrences.get(base) ?? 0;
    occurrences.set(base, occurrence + 1);
    headings.push({
      id: occurrence === 0 ? base : `${base}-${occurrence}`,
      text,
      level,
    });
  }

  return headings;
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
