'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const items = [
  { id: 'profile', label: '个人档案' },
  { id: 'experience', label: '工作经历' },
  { id: 'projects', label: '项目案例' },
  { id: 'achievements', label: '数据成果' },
  { id: 'education', label: '教育与证书' },
  { id: 'contact', label: '联系方式' },
];

export function WorkDiaryNav() {
  const [active, setActive] = useState(items[0].id);

  useEffect(() => {
    const sections = items
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0 }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="工作日记章节导航"
      className="group fixed left-0 top-1/2 z-40 hidden -translate-y-1/2 md:block"
    >
      <div className="w-6 overflow-hidden rounded-r-lg border border-l-0 border-white/[0.12] bg-white/[0.06] py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.10),inset_0_0_24px_rgba(255,255,255,0.04),0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-2xl backdrop-saturate-150 transition-[width,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:w-44 group-hover:bg-white/[0.09] group-hover:border-white/[0.16]">
        <div className="flex items-center gap-2.5 px-2 pb-2 group-hover:px-3">
          <span className="text-[11px] font-mono text-[var(--primary)]/70">&gt;</span>
          <span className="whitespace-nowrap text-[10px] font-mono uppercase tracking-[0.2em] text-white/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            SECTIONS
          </span>
        </div>

        {items.map((item) => {
          const isActive = active === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={cn(
                'flex items-center gap-2.5 px-2 py-2.5 transition-colors group-hover:px-3',
                isActive ? 'bg-[var(--primary)]/[0.06]' : 'hover:bg-white/[0.03]'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full transition-all',
                  isActive
                    ? 'bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]'
                    : 'bg-white/20'
                )}
              />
              <span
                className={cn(
                  'whitespace-nowrap font-mono text-xs opacity-0 transition-opacity duration-200 group-hover:opacity-100',
                  isActive ? 'text-[var(--primary)]' : 'text-muted-foreground'
                )}
              >
                {item.label}
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
