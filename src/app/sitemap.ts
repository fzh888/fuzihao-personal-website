import type { MetadataRoute } from 'next';
import { getDb } from '@/lib/supabase';
import { absoluteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const routes: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/timeline'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/portfolio'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/notes'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteUrl('/articles'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/wall'), lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: absoluteUrl('/contact'), lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: absoluteUrl('/privacy'), lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: absoluteUrl('/terms'), lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const db = getDb();
    const [{ data: articles }, { data: subjects }] = await Promise.all([
      db
        .from('articles')
        .select('id, updated_at, published_at')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(500),
      db
        .from('note_subjects')
        .select('id, created_at')
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

    for (const article of articles ?? []) {
      routes.push({
        url: absoluteUrl(`/articles/${article.id}`),
        lastModified: new Date(article.updated_at ?? article.published_at),
        changeFrequency: 'monthly',
        priority: 0.8,
      });
    }
    for (const subject of subjects ?? []) {
      routes.push({
        url: absoluteUrl(`/notes/${subject.id}`),
        lastModified: new Date(subject.created_at),
        changeFrequency: 'weekly',
        priority: 0.6,
      });
    }
  } catch {
    // Public static routes remain available if the database is temporarily offline.
  }

  return routes;
}
