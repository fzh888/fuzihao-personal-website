"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  /** 当前页码，从 1 开始 */
  page: number;
  /** 总页数 */
  totalPages: number;
  /** 页码变化回调 */
  onChange: (page: number) => void;
  className?: string;
}

/** 生成页码序列，页数过多时用省略号收拢 */
function buildPages(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: (number | "gap")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("gap");
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < total - 1) pages.push("gap");
  pages.push(total);

  return pages;
}

const baseClass =
  "inline-flex h-10 min-w-10 items-center justify-center rounded border font-mono text-xs transition-all duration-200";

const idleClass =
  "border-white/10 bg-white/[0.02] text-[#94a3b8] hover:border-[var(--primary)]/40 hover:bg-[var(--primary)]/[0.06] hover:text-[var(--primary)]";

const activeClass =
  "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)] shadow-[0_0_16px_-6px_var(--primary)]";

/** 终端风分页条 */
export function Pagination({ page, totalPages, onChange, className = "" }: PaginationProps) {
  if (totalPages <= 1) return null;

  const current = Math.min(Math.max(page, 1), totalPages);
  const pages = buildPages(current, totalPages);
  const disabledPrev = current <= 1;
  const disabledNext = current >= totalPages;

  return (
    <nav
      aria-label="分页"
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      <button
        type="button"
        aria-label="上一页"
        disabled={disabledPrev}
        onClick={() => onChange(current - 1)}
        className={`${baseClass} ${idleClass} ${disabledPrev ? "cursor-not-allowed opacity-30 hover:border-white/10 hover:bg-white/[0.02] hover:text-[#94a3b8]" : ""}`}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {pages.map((item, index) =>
        item === "gap" ? (
          <span
            key={`gap-${index}`}
            className="inline-flex h-10 min-w-6 items-center justify-center font-mono text-xs text-[#94a3b8]/40"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={`第 ${item} 页`}
            aria-current={item === current ? "page" : undefined}
            onClick={() => onChange(item)}
            className={`${baseClass} ${item === current ? activeClass : idleClass}`}
          >
            {String(item).padStart(2, "0")}
          </button>
        )
      )}

      <button
        type="button"
        aria-label="下一页"
        disabled={disabledNext}
        onClick={() => onChange(current + 1)}
        className={`${baseClass} ${idleClass} ${disabledNext ? "cursor-not-allowed opacity-30 hover:border-white/10 hover:bg-white/[0.02] hover:text-[#94a3b8]" : ""}`}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}
