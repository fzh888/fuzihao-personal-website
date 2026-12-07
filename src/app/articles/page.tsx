'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, Loader2, FileText } from 'lucide-react';
import { SectionHeader } from '@/components/section-header';
import { isAllowedMediaUrl } from '@/lib/media-url';
import { Pagination } from '@/components/pagination';

const PAGE_SIZE = 10;

interface ArticleListItem {
  id: string;
  title: string;
  summary: string | null;
  cover_url: string | null;
  tags: string | null;
  status: string;
  published_at: string;
  created_at: string;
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

export default function ArticlesPage() {
  const [articles, setArticles] = useState<ArticleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/articles?page=${page}&pageSize=${PAGE_SIZE}`)
      .then((res) => res.json())
      .then((data) => {
        if (!alive || !data.success) return;
        setArticles(data.data);
        setTotal(Number(data.meta?.total ?? data.data.length));
        setTotalPages(Number(data.meta?.totalPages ?? 1));
      })
      .catch(() => {
        if (alive) setArticles([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [page]);

  const currentPage = Math.min(page, totalPages);
  const handlePageChange = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen pt-28 pb-24">
      <div className="section-container max-w-5xl">
        <SectionHeader
          title="文章"
          subtitle="想法正在加载 | THOUGHT.LOAD()"
          highlight="ARTICLES"
        />

        <div className="mb-10 flex items-center justify-between">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {'//'} total {String(total).padStart(2, '0')} posts
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--primary)]" />
          </div>
        ) : articles.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
            <FileText className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">还没有文章，第一篇正在路上</p>
          </div>
        ) : (
          <div className="space-y-5">
            {articles.map((article, index) => {
              const tags = parseTags(article.tags);
              const coverUrl = isAllowedMediaUrl(article.cover_url) ? article.cover_url : null;
              return (
                <motion.article
                  key={article.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.45, delay: Math.min(index * 0.04, 0.2) }}
                >
                  <Link
                    href={`/articles/${article.id}`}
                    className="glass-card group flex flex-col gap-5 p-5 transition-all hover:-translate-y-1 hover:neon-border md:flex-row md:p-6"
                  >
                    {coverUrl && (
                      <div className="h-36 w-full shrink-0 overflow-hidden rounded-md border border-white/[0.08] md:h-28 md:w-44">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={coverUrl}
                          alt={article.title}
                          className="h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(article.published_at)}
                        </span>
                        <span className="text-white/15">/</span>
                        <span className="text-[var(--primary)]/70">
                          #{String(total - ((currentPage - 1) * PAGE_SIZE + index)).padStart(2, '0')}
                        </span>
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] normal-case text-muted-foreground"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <h2 className="mb-2 text-lg font-bold text-foreground transition-colors group-hover:text-[var(--primary)] md:text-xl">
                        {article.title}
                      </h2>

                      {article.summary && (
                        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                          {article.summary}
                        </p>
                      )}

                      <span className="mt-3 inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent)] opacity-70 transition-opacity group-hover:opacity-100">
                        阅读全文
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                </motion.article>
              );
            })}
          </div>
        )}

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onChange={handlePageChange}
          className="mt-10"
        />
      </div>
    </main>
  );
}
