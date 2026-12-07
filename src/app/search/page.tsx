import type { Metadata } from 'next';
import Link from 'next/link';
import { BookMarked, Calendar, FileText, Search } from 'lucide-react';
import { SectionHeader } from '@/components/section-header';
import { getDb } from '@/lib/supabase';
import { escapeLikePattern } from '@/lib/article-headings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '站内搜索',
  description: '搜索 Banana 的文章和学习笔记。',
  robots: { index: false, follow: true },
};

interface SearchParams {
  q?: string;
  type?: string;
  tag?: string;
  year?: string;
}

interface ArticleResult {
  id: string;
  title: string;
  summary: string | null;
  tags: string | null;
  published_at: string;
}

interface NoteResult {
  id: string;
  subject_id: string;
  title: string;
  content: string | null;
  note_date: string;
}

interface NoteSubject {
  id: string;
  name: string;
}

function parseTags(value: string | null): string[] {
  return value
    ? value
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    : [];
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value ?? '').trim();
}

async function searchContent(params: SearchParams) {
  const q = one(params.q).slice(0, 100);
  const type = ['articles', 'notes'].includes(one(params.type)) ? one(params.type) : 'all';
  const tag = one(params.tag).slice(0, 50);
  const yearValue = Number(one(params.year));
  const year =
    Number.isInteger(yearValue) && yearValue >= 2000 && yearValue <= 2100
      ? yearValue
      : null;
  const pattern = q ? `%${escapeLikePattern(q)}%` : '';
  const db = getDb();

  const [tagsResult, subjectsResult] = await Promise.all([
    db.from('articles').select('tags').eq('status', 'published').limit(200),
    db.from('note_subjects').select('id, name').order('name', { ascending: true }),
  ]);
  if (tagsResult.error) throw new Error(tagsResult.error.message);
  if (subjectsResult.error) throw new Error(subjectsResult.error.message);

  let articleQuery = db
    .from('articles')
    .select('id, title, summary, tags, published_at')
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(60);
  if (q) articleQuery = articleQuery.ilike('title', pattern);
  if (tag) articleQuery = articleQuery.ilike('tags', `%${escapeLikePattern(tag)}%`);
  if (year) {
    articleQuery = articleQuery
      .gte('published_at', `${year}-01-01T00:00:00`)
      .lt('published_at', `${year + 1}-01-01T00:00:00`);
  }

  let noteQuery = db
    .from('note_entries')
    .select('id, subject_id, title, content, note_date')
    .order('note_date', { ascending: false })
    .limit(60);
  if (q) noteQuery = noteQuery.ilike('title', pattern);
  if (year) {
    noteQuery = noteQuery
      .gte('note_date', `${year}-01-01`)
      .lt('note_date', `${year + 1}-01-01`);
  }

  const [articleResult, noteResult] = await Promise.all([
    type === 'notes' ? Promise.resolve({ data: [], error: null }) : articleQuery,
    type === 'articles' ? Promise.resolve({ data: [], error: null }) : noteQuery,
  ]);
  if (articleResult.error) throw new Error(articleResult.error.message);
  if (noteResult.error) throw new Error(noteResult.error.message);

  const counts = new Map<string, number>();
  for (const row of tagsResult.data ?? []) {
    for (const item of parseTags(row.tags)) {
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
  }
  const tags = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
    .slice(0, 18)
    .map(([value, count]) => ({ value, count }));

  return {
    q,
    type,
    tag,
    year,
    articles: (articleResult.data ?? []) as ArticleResult[],
    notes: (noteResult.data ?? []) as NoteResult[],
    subjects: (subjectsResult.data ?? []) as NoteSubject[],
    tags,
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const result = await searchContent(params);
  const subjectNames = new Map(result.subjects.map((subject) => [subject.id, subject.name]));
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: Math.max(1, currentYear - 2018) }, (_, index) => currentYear - index);
  const total = result.articles.length + result.notes.length;

  return (
    <main className="min-h-screen pb-24 pt-28">
      <div className="section-container max-w-5xl">
        <SectionHeader
          title="站内搜索"
          subtitle="查找文章与学习笔记 | SEARCH.READ()"
          highlight="SEARCH"
        />

        <form
          action="/search"
          className="glass-card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_130px_150px_110px_auto]"
        >
          <label className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              name="q"
              defaultValue={result.q}
              placeholder="按标题搜索"
              className="h-11 w-full rounded-md border border-[var(--border)] bg-black/25 pl-9 pr-3 text-sm outline-none focus:border-[var(--primary)]/50"
            />
          </label>
          <select
            name="type"
            defaultValue={result.type}
            className="h-11 rounded-md border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]/50"
          >
            <option value="all">全部内容</option>
            <option value="articles">文章</option>
            <option value="notes">学习笔记</option>
          </select>
          <input
            name="tag"
            defaultValue={result.tag}
            list="search-tags"
            placeholder="文章标签"
            className="h-11 rounded-md border border-[var(--border)] bg-black/25 px-3 text-sm outline-none focus:border-[var(--primary)]/50"
          />
          <select
            name="year"
            defaultValue={result.year ? String(result.year) : ''}
            className="h-11 rounded-md border border-[var(--border)] bg-[var(--card)] px-3 text-sm outline-none focus:border-[var(--primary)]/50"
          >
            <option value="">全部年份</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-11 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-5 font-mono text-xs text-[var(--primary)] hover:bg-[var(--primary)]/15"
          >
            搜索
          </button>
        </form>

        <datalist id="search-tags">
          {result.tags.map((tag) => (
            <option key={tag.value} value={tag.value} />
          ))}
        </datalist>

        <div className="mb-8 flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {'//'} TAGS
          </span>
          {result.tags.map((tag) => (
            <Link
              key={tag.value}
              href={`/search?tag=${encodeURIComponent(tag.value)}&type=articles`}
              className={`rounded border px-2 py-1 font-mono text-[10px] transition-colors ${
                result.tag === tag.value
                  ? 'border-[var(--primary)]/45 bg-[var(--primary)]/10 text-[var(--primary)]'
                  : 'border-[var(--border)] text-muted-foreground hover:border-[var(--primary)]/30 hover:text-[var(--primary)]'
              }`}
            >
              #{tag.value} <span className="opacity-50">{tag.count}</span>
            </Link>
          ))}
        </div>

        <div className="mb-5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {'//'} {total} RESULTS
        </div>

        {total === 0 ? (
          <div className="glass-card p-12 text-center">
            <Search className="mx-auto mb-4 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">没有找到匹配内容，换个关键词试试</p>
          </div>
        ) : (
          <div className="space-y-8">
            {result.articles.length > 0 && (
              <section>
                <h2 className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--primary)]">
                  <FileText className="h-4 w-4" />
                  文章 · {result.articles.length}
                </h2>
                <div className="space-y-3">
                  {result.articles.map((article) => (
                    <Link
                      key={article.id}
                      href={`/articles/${article.id}`}
                      className="group block rounded-lg border border-[var(--border)] bg-[var(--card)]/55 p-5 transition-colors hover:border-[var(--primary)]/35"
                    >
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(article.published_at)}
                        </span>
                        {parseTags(article.tags).map((tag) => (
                          <span key={tag} className="text-[var(--accent)]/70">
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <h3 className="mt-2 text-lg font-semibold group-hover:text-[var(--primary)]">
                        {article.title}
                      </h3>
                      {article.summary && (
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                          {article.summary}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {result.notes.length > 0 && (
              <section>
                <h2 className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
                  <BookMarked className="h-4 w-4" />
                  学习笔记 · {result.notes.length}
                </h2>
                <div className="space-y-3">
                  {result.notes.map((note) => (
                    <Link
                      key={note.id}
                      href={`/notes/${note.subject_id}`}
                      className="group block rounded-lg border border-[var(--border)] bg-[var(--card)]/55 p-5 transition-colors hover:border-[var(--accent)]/35"
                    >
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {subjectNames.get(note.subject_id) ?? '学习笔记'} · {formatDate(note.note_date)}
                      </div>
                      <h3 className="mt-2 text-base font-semibold group-hover:text-[var(--accent)]">
                        {note.title}
                      </h3>
                      {note.content && (
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                          {note.content}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
