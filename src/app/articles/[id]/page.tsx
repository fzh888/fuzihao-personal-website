import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Calendar, Clock } from 'lucide-react';
import { getDb } from '@/lib/supabase';
import { MarkdownRenderer } from '@/components/markdown-renderer';
import { ArticleThemeToggle } from '@/components/article-theme-toggle';
import {
  ArticleReadingProgress,
  ArticleShare,
  ArticleTableOfContents,
  MobileArticleTableOfContents,
} from '@/components/article-reading-tools';
import { isAllowedMediaUrl } from '@/lib/media-url';
import { extractArticleHeadings } from '@/lib/article-headings';
import { absoluteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

interface Article {
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  cover_url: string | null;
  tags: string | null;
  status: string;
  published_at: string;
  created_at: string;
  updated_at: string | null;
}

interface ArticleLink {
  id: string;
  title: string;
  summary: string | null;
  tags: string | null;
  published_at: string;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function parseTags(tags: string | null): string[] {
  if (!tags) return [];
  return tags
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

const getArticle = cache(async (id: string): Promise<Article | null> => {
  const { data, error } = await getDb()
    .from('articles')
    .select(
      'id, title, summary, content, cover_url, tags, status, published_at, created_at, updated_at'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`读取文章失败: ${error.message}`);
  return (data as Article | null) ?? null;
});

const getArticleConnections = cache(async (article: Article) => {
  const db = getDb();
  const [olderResult, newerResult, recentResult] = await Promise.all([
    db
      .from('articles')
      .select('id, title, published_at')
      .eq('status', 'published')
      .lt('published_at', article.published_at)
      .order('published_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from('articles')
      .select('id, title, published_at')
      .eq('status', 'published')
      .gt('published_at', article.published_at)
      .order('published_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
    db
      .from('articles')
      .select('id, title, summary, tags, published_at')
      .eq('status', 'published')
      .neq('id', article.id)
      .order('published_at', { ascending: false })
      .limit(20),
  ]);

  if (olderResult.error) throw new Error(`读取上一篇失败: ${olderResult.error.message}`);
  if (newerResult.error) throw new Error(`读取下一篇失败: ${newerResult.error.message}`);
  if (recentResult.error) throw new Error(`读取相关文章失败: ${recentResult.error.message}`);

  const currentTags = new Set(parseTags(article.tags).map((tag) => tag.toLowerCase()));
  const recent = (recentResult.data ?? []) as ArticleLink[];
  const related = recent
    .map((item) => ({
      ...item,
      overlap: parseTags(item.tags).filter((tag) => currentTags.has(tag.toLowerCase()))
        .length,
    }))
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, 3);

  return {
    older: olderResult.data as ArticleLink | null,
    newer: newerResult.data as ArticleLink | null,
    related,
  };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article || article.status !== 'published') {
    return { robots: { index: false, follow: false } };
  }

  const coverUrl = isAllowedMediaUrl(article.cover_url)
    ? absoluteUrl(article.cover_url)
    : absoluteUrl('/opengraph-image');
  const description = article.summary || `Banana 的文章：${article.title}`;

  return {
    title: article.title,
    description,
    alternates: { canonical: `/articles/${article.id}` },
    openGraph: {
      type: 'article',
      url: absoluteUrl(`/articles/${article.id}`),
      title: article.title,
      description,
      publishedTime: article.published_at,
      modifiedTime: article.updated_at ?? article.published_at,
      images: [{ url: coverUrl, alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
      images: [coverUrl],
    },
  };
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article) notFound();
  if (article.status !== 'published') notFound();
  const connections = await getArticleConnections(article);

  const tags = parseTags(article.tags);
  const headings = extractArticleHeadings(article.content, 4);
  const words = (article.content ?? '').replace(/\s/g, '').length;
  const readMinutes = Math.max(1, Math.round(words / 400));
  const coverUrl = isAllowedMediaUrl(article.cover_url) ? article.cover_url : null;
  const articleJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.summary ?? undefined,
    datePublished: article.published_at,
    dateModified: article.updated_at ?? article.published_at,
    mainEntityOfPage: absoluteUrl(`/articles/${article.id}`),
    author: { '@type': 'Person', name: '付子豪', alternateName: 'Banana' },
    image: coverUrl ? absoluteUrl(coverUrl) : absoluteUrl('/opengraph-image'),
  }).replace(/</g, '\\u003c');

  return (
    <main className="relative min-h-screen pt-28 pb-24">
      <ArticleReadingProgress />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: articleJsonLd }}
      />
      {/* Drafting-paper ripples: only painted while the paper theme is active */}
      <div aria-hidden className="pointer-events-none">
        <span className="paper-ripple" style={{ top: '26%', left: '12%' }} />
        <span className="paper-ripple" style={{ top: '58%', right: '16%', animationDelay: '2.6s' }} />
        <span className="paper-ripple" style={{ top: '78%', left: '34%', animationDelay: '5.4s' }} />
      </div>

      <div className="section-container relative max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link
            href="/articles"
            className="inline-flex items-center gap-2 font-mono text-xs text-muted-foreground transition-colors hover:text-[var(--primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            全部文章
          </Link>
          <ArticleThemeToggle />
        </div>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_220px]">
          <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3 w-3" />
            {formatDate(article.published_at)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3 w-3" />
            {readMinutes} min read
          </span>
          {tags.map((tag) => (
            <Link
              key={tag}
              href={`/articles?q=${encodeURIComponent(tag)}`}
              className="rounded border border-[var(--primary)]/20 bg-[var(--primary)]/5 px-1.5 py-0.5 normal-case text-[var(--primary)]/70"
            >
              {tag}
            </Link>
          ))}
        </div>

        <h1 className="text-gradient text-3xl leading-tight font-bold tracking-tight md:text-4xl">
          {article.title}
        </h1>

        {article.summary && (
          <p className="mt-4 border-l-2 border-[var(--primary)]/30 pl-4 font-mono text-sm leading-relaxed text-muted-foreground">
            {article.summary}
          </p>
        )}

        {coverUrl && (
          <div className="mt-8 overflow-hidden rounded-lg border border-[var(--border)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={article.title} className="h-auto w-full object-cover" />
          </div>
        )}

        <MobileArticleTableOfContents headings={headings} />

        <div className="mt-10 border-t border-[var(--border)] pt-8">
          {article.content ? (
            <MarkdownRenderer content={article.content} />
          ) : (
            <p className="font-mono text-sm text-muted-foreground">{'//'} 正文还未填写</p>
          )}
        </div>

        <div className="mt-12 border-t border-[var(--border)] pt-6">
          <ArticleShare title={article.title} />
        </div>

        {connections.related.length > 0 && (
          <section className="mt-14 border-t border-[var(--border)] pt-8">
            <h2 className="mb-5 font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--primary)]">
              {'//'} RELATED ARTICLES
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {connections.related.map((related) => (
                <Link
                  key={related.id}
                  href={`/articles/${related.id}`}
                  className="group rounded-lg border border-[var(--border)] bg-[var(--card)]/60 p-4 transition-colors hover:border-[var(--primary)]/35"
                >
                  <p className="line-clamp-2 text-sm font-semibold leading-6 group-hover:text-[var(--primary)]">
                    {related.title}
                  </p>
                  {related.summary && (
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {related.summary}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-12 grid gap-3 border-t border-[var(--border)] pt-6 sm:grid-cols-2">
          {connections.older ? (
            <Link
              href={`/articles/${connections.older.id}`}
              className="group rounded-lg border border-[var(--border)] p-4 hover:border-[var(--primary)]/35"
            >
              <span className="font-mono text-[10px] text-muted-foreground">
                {'//'} 上一篇
              </span>
              <span className="mt-2 flex items-center gap-2 text-sm text-foreground group-hover:text-[var(--primary)]">
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="line-clamp-1">{connections.older.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {connections.newer && (
            <Link
              href={`/articles/${connections.newer.id}`}
              className="group rounded-lg border border-[var(--border)] p-4 text-right hover:border-[var(--primary)]/35"
            >
              <span className="font-mono text-[10px] text-muted-foreground">
                {'//'} 下一篇
              </span>
              <span className="mt-2 flex items-center justify-end gap-2 text-sm text-foreground group-hover:text-[var(--primary)]">
                <span className="line-clamp-1">{connections.newer.title}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </span>
            </Link>
          )}
        </div>

        <div className="mt-10 flex items-center justify-between">
          <Link
            href="/articles"
            className="inline-flex items-center gap-2 rounded-md border border-[var(--primary)]/30 px-4 py-2 font-mono text-xs text-[var(--primary)] transition-all hover:bg-[var(--primary)]/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回列表
          </Link>
        </div>
          </div>

          <ArticleTableOfContents headings={headings} />
        </div>
      </div>
    </main>
  );
}
