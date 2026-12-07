"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { IterationSection } from "@/components/iteration-section";
import { GlitchText } from "@/components/glitch-text";
import { InlineSearch } from "@/components/inline-search";
import {
  SubjectCard,
  sortSubjectsLatestFirst,
  type NoteSubjectSummary,
} from "@/components/subject-card";
import {
  ProjectTimeline,
  sortProjectsLatestFirst,
  type ProjectEntry,
} from "@/components/project-timeline";
import { HorizontalRail, RAIL_ITEM_CLASS } from "@/components/horizontal-rail";
import { normalizeSearchQuery } from "@/lib/search-query";

const SUBJECT_LIMIT = 8;
const PROJECT_LIMIT = 8;

function TimelinePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = normalizeSearchQuery(searchParams.get("q"));
  const [query, setQuery] = useState(urlQuery);
  const [appliedQuery, setAppliedQuery] = useState(urlQuery);
  const [entries, setEntries] = useState<ProjectEntry[]>([]);
  const [subjects, setSubjects] = useState<NoteSubjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectTotal, setProjectTotal] = useState(0);
  const [subjectTotal, setSubjectTotal] = useState(0);

  useEffect(() => {
    setQuery(urlQuery);
    setAppliedQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    const subjectParams = new URLSearchParams({
      page: "1",
      pageSize: String(SUBJECT_LIMIT),
    });
    const projectParams = new URLSearchParams({
      category: "portfolio",
      page: "1",
      pageSize: String(PROJECT_LIMIT),
    });
    if (appliedQuery) {
      subjectParams.set("q", appliedQuery);
      projectParams.set("q", appliedQuery);
    }

    Promise.all([
      fetch(`/api/note-subjects?${subjectParams.toString()}`).then((res) => res.json()),
      fetch(`/api/timeline?${projectParams.toString()}`).then((res) => res.json()),
    ])
      .then(([subjectRes, entryRes]) => {
        if (!alive) return;
        if (subjectRes?.success && Array.isArray(subjectRes.data)) {
          setSubjects(subjectRes.data as NoteSubjectSummary[]);
          setSubjectTotal(Number(subjectRes.meta?.total ?? subjectRes.data.length));
        }
        if (entryRes?.success && Array.isArray(entryRes.data)) {
          setEntries(entryRes.data as ProjectEntry[]);
          setProjectTotal(Number(entryRes.meta?.total ?? entryRes.data.length));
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
  }, [appliedQuery]);

  const latestSubjects = sortSubjectsLatestFirst(subjects);
  const latestProjects = sortProjectsLatestFirst(entries);

  const handleSearch = (value: string) => {
    const nextQuery = normalizeSearchQuery(value);
    setQuery(nextQuery);
    setAppliedQuery(nextQuery);

    const params = new URLSearchParams(searchParams.toString());
    if (nextQuery) params.set("q", nextQuery);
    else params.delete("q");
    const suffix = params.toString();
    router.replace(suffix ? `/timeline?${suffix}` : "/timeline", { scroll: false });
  };

  return (
    <main className="min-h-screen pt-28 pb-20 px-4">
      <div className="max-w-7xl mx-auto">
        <IterationSection version="v∞.0" label="作品集 // ACTIVE">
          <GlitchText as="h1" className="text-4xl md:text-5xl font-bold text-[#e2e8f0] mb-4">
            作品集 <span className="text-[var(--primary)]">{'//'}</span> 学习笔记
          </GlitchText>
          <p className="text-[#94a3b8] text-lg max-w-2xl">
            路漫漫其修远兮，吾将上下而求索。
            <span className="block mt-2 text-right text-[#94a3b8]/70 font-mono">——屈原</span>
          </p>
        </IterationSection>

        <div className="mb-10">
          <InlineSearch
            value={query}
            loading={loading}
            placeholder="只搜索本页的作品项目和科目笔记"
            onChange={setQuery}
            onSearch={handleSearch}
          />
        </div>

        {/* 作品项目 */}
        <IterationSection version="v∞.1" label="PORTFOLIO // 作品项目">
          {loading ? null : latestProjects.length === 0 ? (
            <div className="glass-card p-10 text-center">
              <p className="text-[#94a3b8] font-mono text-sm">
                {appliedQuery
                  ? `// 没有找到与“${appliedQuery}”匹配的作品项目`
                  : "// 作品项目还在整理中"}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] text-[#94a3b8]/50">
                  {appliedQuery ? "MATCH" : "LATEST"}{" "}
                  {String(latestProjects.length).padStart(2, "0")} /{" "}
                  {String(projectTotal).padStart(2, "0")}
                </span>
              </div>

              <ProjectTimeline entries={latestProjects} layout="rail" />
            </>
          )}

          <div className="mt-12 flex justify-center">
            <Link
              href="/portfolio"
              className="group inline-flex items-center gap-2 rounded border border-white/10 bg-white/[0.03] px-5 py-2 font-mono text-[11px] tracking-wider text-[#94a3b8] transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
            >
              查看全部
              <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </IterationSection>

        {/* 科目笔记 */}
        <IterationSection version="v∞.2" label="LEARNING // 科目笔记">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" />
            </div>
          ) : latestSubjects.length === 0 ? (
            <div className="glass-card p-10 text-center">
              <p className="text-[#94a3b8] font-mono text-sm">
                {appliedQuery
                  ? `// 没有找到与“${appliedQuery}”匹配的科目笔记`
                  : "// 科目笔记还在整理中"}
              </p>
            </div>
          ) : (
            <div className="mb-16">
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] text-[#94a3b8]/50">
                  {appliedQuery ? "MATCH" : "LATEST"}{" "}
                  {String(latestSubjects.length).padStart(2, "0")} /{" "}
                  {String(subjectTotal).padStart(2, "0")}
                </span>
                <Link
                  href="/notes"
                  className="group inline-flex items-center gap-1.5 rounded border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[11px] tracking-wider text-[#94a3b8] transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
                >
                  查看全部
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              <HorizontalRail label="科目笔记" itemClassName={RAIL_ITEM_CLASS}>
                {latestSubjects.map((subject, i) => (
                  <SubjectCard key={subject.id} subject={subject} index={i} />
                ))}
              </HorizontalRail>
            </div>
          )}
        </IterationSection>
      </div>
    </main>
  );
}

export default function TimelinePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4 pb-20 pt-28">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--primary)]" />
        </main>
      }
    >
      <TimelinePageContent />
    </Suspense>
  );
}
