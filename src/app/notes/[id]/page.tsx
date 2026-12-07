"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BookMarked,
  Calendar,
  ChevronDown,
  Image as ImageIcon,
  Loader2,
  Video,
} from "lucide-react";
import { GlitchText } from "@/components/glitch-text";
import { WallMedia } from "@/components/wall-media";
import { Pagination } from "@/components/pagination";
import type { WallMediaItem } from "@/lib/wall-media";

const PAGE_SIZE = 10;

interface NoteSubject {
  id: string;
  name: string;
  summary: string | null;
  sort_order: number | null;
  created_at: string;
}

interface NoteEntry {
  id: string;
  subject_id: string;
  title: string;
  content: string | null;
  media: WallMediaItem[];
  note_date: string;
  created_at: string;
  updated_at: string | null;
}

interface NotesMeta {
  page: number;
  total: number;
  totalPages: number;
  latestNoteAt: string | null;
  earliestNoteAt: string | null;
}

function formatDay(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

function formatWeekday(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
}

function NoteItem({
  note,
  index,
  total,
  open,
  onToggle,
}: {
  note: NoteEntry;
  index: number;
  total: number;
  open: boolean;
  onToggle: () => void;
}) {
  const images = note.media.filter((m) => m.type === "image").length;
  const videos = note.media.filter((m) => m.type === "video").length;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative pl-9 md:pl-14 pb-10 last:pb-0"
    >
      {/* 时间轴节点 */}
      <span className="absolute left-[5px] md:left-[9px] top-2 w-3 h-3 rounded-full bg-[var(--background-deep)] border-2 border-[var(--primary)] shadow-[0_0_10px_var(--primary)] z-10">
        {open && <span className="absolute inset-0 rounded-full bg-[var(--primary)] animate-ping opacity-40" />}
      </span>

      <div className="glass-card overflow-hidden hover:neon-border transition-all">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="w-full text-left px-4 md:px-5 py-4 flex items-start gap-3 group"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-[var(--primary)] tracking-wider">
                <Calendar className="w-3 h-3" />
                {formatDay(note.note_date)}
              </span>
              <span className="text-[10px] font-mono text-[#94a3b8]/60">
                {formatWeekday(note.note_date)}
              </span>
              <span className="text-[10px] font-mono text-[#94a3b8]/40">
                DAY {String(total - index).padStart(3, "0")}
              </span>
              {(images > 0 || videos > 0) && (
                <span className="inline-flex items-center gap-2 text-[10px] font-mono text-[#94a3b8]/60">
                  {images > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" />
                      {images}
                    </span>
                  )}
                  {videos > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Video className="w-3 h-3" />
                      {videos}
                    </span>
                  )}
                </span>
              )}
            </div>
            <h3 className="text-base md:text-lg font-bold text-[#e2e8f0] group-hover:text-[var(--primary)] transition-colors break-words">
              {note.title}
            </h3>
          </div>
          <ChevronDown
            className={`w-4 h-4 mt-1 shrink-0 text-[#94a3b8] transition-transform duration-300 ${
              open ? "rotate-180 text-[var(--primary)]" : ""
            }`}
          />
        </button>

        {open && (
          <div className="px-4 md:px-5 pb-5 border-t border-white/5 pt-4">
            {note.content ? (
              <div className="text-sm text-[#cbd5e1] leading-relaxed whitespace-pre-wrap break-words">
                {note.content}
              </div>
            ) : (
              <p className="text-xs font-mono text-[#94a3b8]/50">{'// 当天没有写下正文，只留了素材'}</p>
            )}
            {note.media.length > 0 && (
              <div className="mt-4">
                <WallMedia media={note.media} />
              </div>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}

export default function NoteSubjectPage() {
  const params = useParams<{ id: string }>();
  const subjectId = typeof params?.id === "string" ? params.id : "";

  const [subject, setSubject] = useState<NoteSubject | null>(null);
  const [notes, setNotes] = useState<NoteEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<NotesMeta | null>(null);

  useEffect(() => {
    if (!subjectId) return;
    let alive = true;
    setLoading(true);

    Promise.all([
      fetch(`/api/note-subjects/${subjectId}`).then((r) => r.json()),
      fetch(
        `/api/note-entries?subject_id=${encodeURIComponent(subjectId)}&page=${page}&pageSize=${PAGE_SIZE}`
      ).then((r) => r.json()),
    ])
      .then(([subjectRes, notesRes]) => {
        if (!alive) return;
        if (subjectRes?.success && subjectRes.data) {
          setSubject(subjectRes.data as NoteSubject);
        } else {
          setNotFound(true);
        }
        const list: NoteEntry[] = notesRes?.success && Array.isArray(notesRes.data) ? notesRes.data : [];
        setNotes(list);
        setOpenId(list[0]?.id ?? null);
        setMeta(
          notesRes?.meta
            ? {
                page: Number(notesRes.meta.page ?? page),
                total: Number(notesRes.meta.total ?? list.length),
                totalPages: Number(notesRes.meta.totalPages ?? 1),
                latestNoteAt:
                  typeof notesRes.meta.latestNoteAt === "string"
                    ? notesRes.meta.latestNoteAt
                    : null,
                earliestNoteAt:
                  typeof notesRes.meta.earliestNoteAt === "string"
                    ? notesRes.meta.earliestNoteAt
                    : null,
              }
            : null
        );
      })
      .catch(() => {
        if (alive) setNotFound(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [subjectId, page]);

  const stats = useMemo(() => {
    if (!meta || meta.total === 0) return null;
    return {
      count: meta.total,
      latest: meta.latestNoteAt ? formatDay(meta.latestNoteAt) : "--",
      earliest: meta.earliestNoteAt ? formatDay(meta.earliestNoteAt) : "--",
    };
  }, [meta]);

  const toggle = useCallback((id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  }, []);

  const handlePageChange = (next: number) => {
    setPage(next);
    setOpenId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loading) {
    return (
      <main className="min-h-screen pt-32 pb-20 px-4">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" />
        </div>
      </main>
    );
  }

  if (notFound || !subject) {
    return (
      <main className="min-h-screen pt-32 pb-20 px-4">
        <div className="max-w-xl mx-auto text-center glass-card p-10">
          <p className="text-[#94a3b8] mb-6 font-mono text-sm">{'// 找不到这个科目'}</p>
          <Link
            href="/timeline"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase tracking-wider border border-[var(--primary)]/40 text-[var(--primary)] rounded hover:bg-[var(--primary)]/10 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回作品集
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen pt-28 pb-20 px-4">
      <div className="max-w-4xl mx-auto">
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
              <BookMarked className="w-3 h-3" />
              SUBJECT {'//'} 科目笔记
            </span>
            {stats && (
              <span className="text-[10px] font-mono text-[#94a3b8]/60">
                {stats.count} 篇 · 最近 {stats.latest}
              </span>
            )}
          </div>

          <GlitchText as="h1" className="text-3xl md:text-5xl font-bold text-[#e2e8f0] mb-3 break-words">
            {subject.name}
          </GlitchText>

          {subject.summary && (
            <p className="text-[#94a3b8] text-base max-w-2xl leading-relaxed">{subject.summary}</p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-4 text-[10px] font-mono text-[#94a3b8]/60">
            <span>START {stats ? stats.earliest : "--"}</span>
            <span className="w-px h-3 bg-white/10" />
            <span>LATEST {stats ? stats.latest : "--"}</span>
            <span className="w-px h-3 bg-white/10" />
            <span className="text-[var(--accent)]">TOTAL {String(stats ? stats.count : 0).padStart(3, "0")}</span>
          </div>
        </motion.header>

        {notes.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <p className="text-[#94a3b8] font-mono text-sm">{'// 这个科目还没有笔记'}</p>
          </div>
        ) : (
          <div className="relative">
            {/* 中轴竖线 */}
            <span className="absolute left-[11px] md:left-[15px] top-2 bottom-2 w-px bg-gradient-to-b from-[var(--primary)]/40 via-[var(--primary)]/15 to-transparent" />
            {notes.map((note, i) => (
              <NoteItem
                key={note.id}
                note={note}
                index={(page - 1) * PAGE_SIZE + i}
                total={meta?.total ?? notes.length}
                open={openId === note.id}
                onToggle={() => toggle(note.id)}
              />
            ))}
          </div>
        )}

        <Pagination
          page={Math.min(page, meta?.totalPages ?? 1)}
          totalPages={meta?.totalPages ?? 1}
          onChange={handlePageChange}
          className="mt-10"
        />
      </div>
    </main>
  );
}
