"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2, Rocket } from "lucide-react";
import { GlitchText } from "@/components/glitch-text";
import { InlineSearch } from "@/components/inline-search";
import {
  ProjectTimeline,
  sortProjectsLatestFirst,
  type ProjectEntry,
} from "@/components/project-timeline";
import { Pagination } from "@/components/pagination";
import { normalizeSearchQuery } from "@/lib/search-query";

const PAGE_SIZE = 10;

function AllProjectsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = normalizeSearchQuery(searchParams.get("q"));
  const [query, setQuery] = useState(urlQuery);
  const [appliedQuery, setAppliedQuery] = useState(urlQuery);
  const [entries, setEntries] = useState<ProjectEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setQuery(urlQuery);
    setAppliedQuery(urlQuery);
    setPage(1);
  }, [urlQuery]);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    const params = new URLSearchParams({
      category: "portfolio",
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (appliedQuery) params.set("q", appliedQuery);

    fetch(`/api/timeline?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (!alive) return;
        if (json?.success && Array.isArray(json.data)) {
          setEntries(json.data as ProjectEntry[]);
          setTotal(Number(json.meta?.total ?? json.data.length));
          setTotalPages(Number(json.meta?.totalPages ?? 1));
        }
      })
      .catch(() => {
        /* 静默失败，展示空态 */
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [appliedQuery, page]);

  const projects = sortProjectsLatestFirst(entries);
  const currentPage = Math.min(page, totalPages);

  const handlePageChange = (next: number) => {
    setPage(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSearch = (value: string) => {
    const nextQuery = normalizeSearchQuery(value);
    setQuery(nextQuery);
    setAppliedQuery(nextQuery);
    setPage(1);

    const params = new URLSearchParams(searchParams.toString());
    if (nextQuery) params.set("q", nextQuery);
    else params.delete("q");
    const suffix = params.toString();
    router.replace(suffix ? `/portfolio?${suffix}` : "/portfolio", { scroll: false });
  };

  return (
    <main className="min-h-screen pt-28 pb-20 px-4">
      <div className="max-w-7xl mx-auto">
        <Link
          href="/timeline"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#94a3b8] hover:text-[var(--primary)] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          返回作品集
        </Link>

        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mt-8 mb-12"
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border border-[var(--primary)]/30 bg-[var(--primary)]/5 text-[var(--primary)] rounded">
              <Rocket className="w-3 h-3" />
              PORTFOLIO {'//'} 全部作品
            </span>
            <span className="text-[10px] font-mono text-[#94a3b8]/60">
              {appliedQuery ? `找到 ${total} 个匹配项目` : `共 ${total} 个项目`}
            </span>
          </div>

          <GlitchText as="h1" className="text-3xl md:text-5xl font-bold text-[#e2e8f0] mb-3">
            全部作品项目
          </GlitchText>
          <p className="text-[#94a3b8] text-base max-w-2xl">
            希望大家喜欢
          </p>
        </motion.header>

        <InlineSearch
          value={query}
          loading={loading}
          placeholder="只搜索作品标题、简介和正文"
          onChange={setQuery}
          onSearch={handleSearch}
        />

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <p className="text-[#94a3b8] font-mono text-sm">
              {appliedQuery
                ? `// 没有找到与“${appliedQuery}”匹配的作品`
                : "// 还没有任何作品项目"}
            </p>
          </div>
        ) : (
          <>
            <ProjectTimeline entries={projects} pageStart={(currentPage - 1) * PAGE_SIZE} />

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

export default function AllProjectsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4 pb-20 pt-28">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--primary)]" />
        </main>
      }
    >
      <AllProjectsPageContent />
    </Suspense>
  );
}
