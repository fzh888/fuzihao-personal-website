"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Layers, Loader2 } from "lucide-react";
import { Pagination } from "@/components/pagination";
import { GlitchText } from "@/components/glitch-text";
import {
  SubjectCard,
  sortSubjectsLatestFirst,
  type NoteSubjectSummary,
} from "@/components/subject-card";

const PAGE_SIZE = 9;

export default function AllNotesPage() {
  const [subjects, setSubjects] = useState<NoteSubjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalNotes, setTotalNotes] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    fetch(`/api/note-subjects?page=${page}&pageSize=${PAGE_SIZE}`)
      .then((res) => res.json())
      .then((json) => {
        if (!alive) return;
        if (json?.success && Array.isArray(json.data)) {
          setSubjects(json.data as NoteSubjectSummary[]);
          setTotal(Number(json.meta?.total ?? json.data.length));
          setTotalNotes(Number(json.meta?.totalNotes ?? 0));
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
  }, [page]);

  const ordered = sortSubjectsLatestFirst(subjects);
  const currentPage = Math.min(page, totalPages);

  const handlePageChange = (next: number) => {
    setPage(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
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
          className="mt-8 mb-10"
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border border-[var(--primary)]/30 bg-[var(--primary)]/5 text-[var(--primary)] rounded">
              <Layers className="w-3 h-3" />
              SUBJECTS {'//'} 全部科目
            </span>
            <span className="text-[10px] font-mono text-[#94a3b8]/60">
              {total} 个科目 · {totalNotes} 篇笔记
            </span>
          </div>

          <GlitchText as="h1" className="text-3xl md:text-5xl font-bold text-[#e2e8f0] mb-3">
            全部学习科目
          </GlitchText>
          <p className="text-[#94a3b8] text-base max-w-2xl">
            每个科目一个笔记本，按创建时间倒序排列，最新的在最前面。
          </p>
        </motion.header>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
        ) : ordered.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <p className="text-[#94a3b8] font-mono text-sm">{'// 还没有任何科目'}</p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ordered.map((subject, i) => (
                <SubjectCard
                  key={subject.id}
                  subject={subject}
                  index={(currentPage - 1) * PAGE_SIZE + i}
                />
              ))}
            </div>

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
