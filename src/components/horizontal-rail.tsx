"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const arrowClass =
  "pointer-events-auto absolute top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md border border-white/10 bg-[var(--background-deep)]/85 text-[#94a3b8] backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)] hover:shadow-[0_0_18px_-2px_color-mix(in_srgb,var(--primary)_45%,transparent)] disabled:pointer-events-none disabled:opacity-0";

/**
 * 横向卡片轨道：单行不换行，超出容器宽度的内容横向隐藏，
 * 左右两侧箭头按「一屏」步长平滑滑动，支持移动端手势滑动 + scroll-snap 吸附。
 */
export function HorizontalRail({
  children,
  itemClassName,
  label,
  className,
}: {
  children: ReactNode;
  /** 每个项目的宽度（控制一屏展示数量） */
  itemClassName?: string;
  /** 无障碍描述 */
  label?: string;
  className?: string;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const count = Children.count(children);

  const sync = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(max > 4 && el.scrollLeft < max - 4);
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    sync();
    const raf = requestAnimationFrame(sync);

    el.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    Array.from(el.children).forEach((child) => observer.observe(child));

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [sync, count]);

  const scrollPage = (direction: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.98, behavior: "smooth" });
  };

  return (
    <div className={cn("group/rail relative", className)}>
      <div
        ref={railRef}
        role="region"
        aria-label={label}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden py-2 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, (child, index) => (
          <div key={index} className={cn("shrink-0 snap-start", itemClassName)}>
            {child}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => scrollPage(-1)}
        disabled={!canLeft}
        aria-label="向左滑动"
        className={cn(arrowClass, "left-1")}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => scrollPage(1)}
        disabled={!canRight}
        aria-label="向右滑动"
        className={cn(arrowClass, "right-1")}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

/** 一屏最多 4 个：手机 1 个（露一点下一张）、平板 2 个、桌面 4 个 */
export const RAIL_ITEM_CLASS = "w-[86%] sm:w-[calc((100%_-_1rem)/2)] lg:w-[calc((100%_-_3rem)/4)]";
