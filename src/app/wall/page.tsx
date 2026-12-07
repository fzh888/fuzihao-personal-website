'use client';

import { useEffect, useState } from 'react';
import { Loader2, MessageSquareQuote } from 'lucide-react';
import { SectionHeader } from '@/components/section-header';
import { WallList, type WallPostItem } from '@/components/wall-list';
import { readWallMedia } from '@/lib/wall-media';
import { Pagination } from '@/components/pagination';

const PAGE_SIZE = 24;

export default function WallPage() {
  const [posts, setPosts] = useState<WallPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/wall?page=${page}&pageSize=${PAGE_SIZE}`)
      .then((res) => res.json())
      .then((json) => {
        if (!alive || !json.success) return;
        setPosts(
          (json.data as WallPostItem[]).map((row) => ({
            ...row,
            content: row.content ?? '',
            media: readWallMedia(row.media),
          }))
        );
        setTotal(Number(json.meta?.total ?? json.data.length));
        setTotalPages(Number(json.meta?.totalPages ?? 1));
      })
      .catch(() => {
        if (alive) setPosts([]);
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
      <div className="section-container max-w-6xl">
        <SectionHeader
          title="吐槽墙"
          subtitle="世间杂音万千，留一方角落，安放情绪。"
          highlight="WALL"
        />

        <div className="mb-8 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <span>
            {'//'} total {String(total).padStart(2, '0')} notes
          </span>
          <span className="hidden sm:inline">{'//'} paste it, then move on</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 font-mono text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
            LOADING WALL...
          </div>
        ) : posts.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center py-24 text-center">
            <MessageSquareQuote className="mb-4 h-8 w-8 text-[var(--primary)]/40" />
            <p className="text-sm text-muted-foreground">墙上一片空白</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
              {'//'} nothing to complain about yet
            </p>
          </div>
        ) : (
          <>
            <WallList posts={posts} />
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onChange={handlePageChange}
              className="mt-10"
            />
          </>
        )}
      </div>
    </main>
  );
}
