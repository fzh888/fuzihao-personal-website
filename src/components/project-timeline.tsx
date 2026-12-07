"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Video,
  X,
} from "lucide-react";
import { HorizontalRail, RAIL_ITEM_CLASS } from "@/components/horizontal-rail";
import { isAllowedMediaUrl } from "@/lib/media-url";

export interface ProjectEntry {
  id: string;
  category: "learning" | "portfolio";
  title: string;
  content_type: "text" | "image" | "video" | "document" | "link";
  content: string | null;
  description: string | null;
  file_url: string | null;
  file_name: string | null;
  link_url: string | null;
  entry_date: string;
  created_at: string;
}

const typeIcons = {
  text: BookOpen,
  image: ImageIcon,
  video: Video,
  document: FileText,
  link: ExternalLink,
};

const typeLabels: Record<string, string> = {
  text: "TEXT",
  image: "IMAGE",
  video: "VIDEO",
  document: "DOC",
  link: "LINK",
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
}

/** 按创建时间倒序（最新发布的在前，与科目列表排序一致）；创建时间相同再按发布日期倒序 */
export function sortProjectsLatestFirst(list: ProjectEntry[]): ProjectEntry[] {
  return [...list]
    .filter((e) => e.category === "portfolio")
    .sort((a, b) => {
      const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (diff !== 0) return diff;
      return new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime();
    });
}

/** 纯色光晕 + 网格占位（无媒体项目、或媒体加载前） */
function PlaceholderBackdrop() {
  return (
    <>
      <div
        className="absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(120% 90% at 15% 10%, color-mix(in srgb, var(--primary) 22%, transparent), transparent 60%), radial-gradient(100% 80% at 85% 90%, color-mix(in srgb, var(--accent) 20%, transparent), transparent 65%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in srgb, var(--primary) 55%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--primary) 55%, transparent) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />
    </>
  );
}

/** 封面预览图：图片直接用，视频取首帧 */
function CoverMedia({ entry }: { entry: ProjectEntry }) {
  const mediaUrl = isAllowedMediaUrl(entry.file_url) ? entry.file_url : null;

  if (mediaUrl && (entry.content_type === "image" || entry.content_type === "link")) {
    return (
      <img
        src={mediaUrl}
        alt={entry.title}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
      />
    );
  }

  if (mediaUrl && entry.content_type === "video") {
    return (
      <video
        src={`${mediaUrl}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-[1.04]"
      />
    );
  }

  return <PlaceholderBackdrop />;
}

/** 弹窗内媒体：完整展示（object-contain），不裁切、不跳转源文件 */
function ModalMedia({ entry, number }: { entry: ProjectEntry; number: string }) {
  const mediaUrl = isAllowedMediaUrl(entry.file_url) ? entry.file_url : null;

  if (mediaUrl && (entry.content_type === "image" || entry.content_type === "link")) {
    return (
      <img
        src={mediaUrl}
        alt={entry.title}
        className="mx-auto block max-h-[52vh] w-auto max-w-full rounded object-contain"
      />
    );
  }

  if (mediaUrl && entry.content_type === "video") {
    return (
      <video
        src={mediaUrl}
        controls
        playsInline
        preload="metadata"
        className="mx-auto block max-h-[52vh] w-auto max-w-full rounded bg-black"
      />
    );
  }

  return (
    <div className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded border border-white/[0.06]">
      <PlaceholderBackdrop />
      <span className="relative font-mono text-6xl font-black leading-none text-white/20 select-none">
        {number}
      </span>
    </div>
  );
}

function ProjectModal({
  entry,
  number,
  onClose,
}: {
  entry: ProjectEntry;
  number: string;
  onClose: () => void;
}) {
  const Icon = typeIcons[entry.content_type];
  const summary = (entry.description || "").trim();
  const contentText = (entry.content || "").trim();
  const showSummary = summary !== "" && contentText !== "" && summary !== contentText;
  const body = contentText || summary;
  const rawLink = (entry.link_url || "").trim();
  const safeLink = /^https?:\/\//i.test(rawLink) ? rawLink : "";
  const hasMedia =
    !!entry.file_url &&
    (entry.content_type === "image" ||
      entry.content_type === "video" ||
      entry.content_type === "link");

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={entry.title}
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-md sm:p-8"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="relative my-auto flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[var(--primary)]/25 bg-[var(--card)] shadow-[0_0_60px_-12px_color-mix(in_srgb,var(--primary)_38%,transparent)]"
      >
        {/* 顶栏 */}
        <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
          <span className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#cbd5e1]">
            <Icon className="h-3 w-3 text-[var(--accent)]" />
            {typeLabels[entry.content_type] ?? "TEXT"}
          </span>
          <span className="font-mono text-[10px] tracking-wider text-[#94a3b8]/60">
            PROJECT {number}
          </span>
          <span className="ml-auto font-mono text-[10px] tracking-wider text-[#94a3b8]/60">
            {formatDate(entry.entry_date)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded border border-white/10 text-[#94a3b8] transition-colors hover:border-[var(--danger)]/50 hover:text-[var(--danger)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 内容：媒体区固定高度，文本区可滚动、弹窗尺寸恒定 */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {hasMedia && (
            <div className="border-b border-white/[0.06] bg-[var(--background-deep)] p-3 sm:p-4">
              <ModalMedia entry={entry} number={number} />
            </div>
          )}

          <div
            className={`p-4 sm:p-6 ${
              hasMedia ? "" : "flex min-h-[48vh] flex-col"
            }`}
          >
            <h2 className="break-words text-lg font-bold leading-snug text-[#e2e8f0] sm:text-xl">
              {entry.title}
            </h2>

            {showSummary && (
              <p className="mt-2 break-words border-l-2 border-[var(--primary)]/30 pl-3 text-[13px] leading-relaxed text-[#94a3b8]/80">
                {summary}
              </p>
            )}

            {body ? (
              <div
                className={`mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#cbd5e1] sm:text-[15px] ${
                  hasMedia
                    ? ""
                    : "flex-1 rounded border border-white/[0.06] bg-white/[0.02] p-4"
                }`}
              >
                {body}
              </div>
            ) : (
              !hasMedia && (
                <p className="mt-3 flex-1 font-mono text-xs tracking-wider text-[#94a3b8]/40">
                  {'// 暂无描述'}
                </p>
              )
            )}

            {entry.content_type === "link" && safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-4 inline-flex max-w-full items-center gap-2 rounded border border-[var(--primary)]/30 bg-[var(--primary)]/[0.06] px-3 py-2 font-mono text-[11px] tracking-wider text-[var(--primary)] transition-colors hover:border-[var(--primary)]/60 hover:bg-[var(--primary)]/[0.12]"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{safeLink}</span>
              </a>
            )}

            {entry.file_name && (
              <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3 font-mono text-[10px] tracking-wider text-[#94a3b8]/50">
                <FileText className="h-3 w-3 shrink-0" />
                <span className="truncate">{entry.file_name}</span>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

function EntryCard({
  entry,
  index,
  onOpen,
}: {
  entry: ProjectEntry;
  index: number;
  onOpen: () => void;
}) {
  const number = String(index + 1).padStart(2, "0");
  const excerpt = entry.description || entry.content || "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        className="group relative flex h-full w-full flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[var(--card)] text-left transition-all duration-300 hover:-translate-y-1 hover:border-[var(--primary)]/40 hover:shadow-[0_0_28px_-8px_color-mix(in_srgb,var(--primary)_35%,transparent)]"
      >
        {/* 封面区 */}
        <div className="relative aspect-[16/10] overflow-hidden border-b border-white/[0.06] bg-[var(--background-deep)]">
          <CoverMedia entry={entry} />

          <span className="absolute left-4 top-3 font-mono text-4xl font-black leading-none text-white/[0.16] select-none">
            {number}
          </span>

          <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded border border-white/10 bg-black/45 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#cbd5e1] backdrop-blur-sm">
            <span className="h-1 w-1 rounded-full bg-[var(--primary)] shadow-[0_0_6px_var(--primary)]" />
            {typeLabels[entry.content_type] ?? "TEXT"}
          </span>

          {/* hover 扫描线 */}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-[var(--primary)] to-transparent transition-transform duration-500 group-hover:scale-x-100" />
        </div>

        {/* 内容区 */}
        <div className="flex flex-1 flex-col p-4">
          <h3 className="text-base font-bold leading-snug text-[#e2e8f0] transition-colors group-hover:text-[var(--primary)]">
            {entry.title}
          </h3>

          {excerpt && (
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#94a3b8]">{excerpt}</p>
          )}

          <div className="mt-auto flex items-center gap-3 border-t border-white/[0.06] pt-3">
            <span className="text-[10px] font-mono tracking-wider text-[#94a3b8]/70">
              {formatDate(entry.entry_date)}
            </span>
            {entry.file_name && entry.content_type === "document" && (
              <span className="truncate text-[10px] font-mono text-[#94a3b8]/50">
                {entry.file_name}
              </span>
            )}
            <Maximize2 className="ml-auto h-3.5 w-3.5 text-[#94a3b8]/40 transition-colors group-hover:text-[var(--primary)]" />
          </div>
        </div>
      </button>
    </motion.div>
  );
}

/** 作品项目列表：卡片网格 / 横向轨道（最新在前），点击卡片打开模态弹窗查看 */
export function ProjectTimeline({
  entries,
  pageStart = 0,
  layout = "grid",
}: {
  entries: ProjectEntry[];
  pageStart?: number;
  layout?: "grid" | "rail";
}) {
  const [active, setActive] = useState<{ entry: ProjectEntry; index: number } | null>(null);

  const close = useCallback(() => setActive(null), []);

  const cards = entries.map((entry, index) => (
    <EntryCard
      key={entry.id}
      entry={entry}
      index={pageStart + index}
      onOpen={() => setActive({ entry, index: pageStart + index })}
    />
  ));

  return (
    <>
      {layout === "rail" ? (
        <HorizontalRail label="作品项目" itemClassName={RAIL_ITEM_CLASS}>
          {cards}
        </HorizontalRail>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards}</div>
      )}

      <AnimatePresence>
        {active && (
          <ProjectModal
            key={active.entry.id}
            entry={active.entry}
            number={String(active.index + 1).padStart(2, "0")}
            onClose={close}
          />
        )}
      </AnimatePresence>
    </>
  );
}
