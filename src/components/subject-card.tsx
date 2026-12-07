"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, NotebookPen } from "lucide-react";

export interface NoteSubjectSummary {
  id: string;
  name: string;
  summary: string | null;
  sort_order: number | null;
  created_at: string;
  noteCount: number;
  latestNoteAt: string | null;
}

export function formatSubjectDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
}

/** 科目卡片：笔记本封面意象，点击进入该科目的笔记页 */
export function SubjectCard({
  subject,
  index,
}: {
  subject: NoteSubjectSummary;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay: (index % 3) * 0.06, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <Link
        href={`/notes/${subject.id}`}
        className="group relative flex h-full flex-col glass-card p-5 overflow-hidden hover:neon-border transition-all hover:-translate-y-1"
      >
        <span className="absolute top-0 left-0 h-px w-0 group-hover:w-full transition-all duration-500 bg-gradient-to-r from-[var(--primary)] to-transparent" />

        <div className="flex items-start justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--accent)]">
            <NotebookPen className="w-3 h-3" />
            SUBJECT {String(index + 1).padStart(2, "0")}
          </span>
          <ArrowUpRight className="w-4 h-4 text-[#94a3b8] group-hover:text-[var(--primary)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all" />
        </div>

        <h3 className="text-lg md:text-xl font-bold text-[#e2e8f0] mb-2 group-hover:text-[var(--primary)] transition-colors break-words">
          {subject.name}
        </h3>

        <p className="text-sm text-[#94a3b8] leading-relaxed line-clamp-2 min-h-[2.75rem]">
          {subject.summary || "还没写科目简介"}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between text-[10px] font-mono text-[#94a3b8]/60 border-t border-white/5">
          <span>
            <span className="text-[var(--primary)]">{String(subject.noteCount).padStart(2, "0")}</span> 篇笔记
          </span>
          <span>{subject.latestNoteAt ? formatSubjectDate(subject.latestNoteAt) : "STARTING"}</span>
        </div>
      </Link>
    </motion.div>
  );
}

/** 按「最新创建」倒序 */
export function sortSubjectsLatestFirst(list: NoteSubjectSummary[]): NoteSubjectSummary[] {
  return [...list].sort((a, b) => {
    const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (diff !== 0) return diff;
    return new Date(b.latestNoteAt ?? 0).getTime() - new Date(a.latestNoteAt ?? 0).getTime();
  });
}
