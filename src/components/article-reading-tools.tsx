'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronDown, Link2, Share2 } from 'lucide-react';
import type { ArticleHeading } from '@/lib/article-headings';

export function ArticleReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div className="fixed left-0 right-0 top-6 z-[60] h-[2px] bg-transparent">
      <div
        className="h-full bg-[var(--primary)] shadow-[0_0_10px_var(--primary)] transition-[width] duration-150"
        style={{ width: `${progress * 100}%` }}
      />
    </div>
  );
}

function TocLinks({ headings }: { headings: ArticleHeading[] }) {
  const [active, setActive] = useState(headings[0]?.id ?? '');

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: '-120px 0px -65% 0px', threshold: [0, 1] }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [headings]);

  return (
    <ol className="space-y-1.5">
      {headings.map((heading) => (
        <li key={heading.id} style={{ paddingLeft: `${Math.max(0, heading.level - 1) * 10}px` }}>
          <a
            href={`#${heading.id}`}
            className={`block border-l py-1 pl-2.5 text-xs leading-5 transition-colors ${
              active === heading.id
                ? 'border-[var(--primary)] text-[var(--primary)]'
                : 'border-white/10 text-muted-foreground hover:border-white/30 hover:text-foreground'
            }`}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

export function ArticleTableOfContents({ headings }: { headings: ArticleHeading[] }) {
  if (!headings.length) return null;

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-28 max-h-[calc(100vh-9rem)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--card)]/70 p-4 backdrop-blur-sm">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--primary)]">
          {'//'} ON THIS PAGE
        </p>
        <TocLinks headings={headings} />
      </div>
    </aside>
  );
}

export function MobileArticleTableOfContents({ headings }: { headings: ArticleHeading[] }) {
  if (!headings.length) return null;

  return (
    <details className="mb-8 rounded-lg border border-[var(--border)] bg-[var(--card)]/60 p-4 lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-xs text-[var(--primary)]">
        本文目录
        <ChevronDown className="h-4 w-4" />
      </summary>
      <div className="mt-3">
        <TocLinks headings={headings} />
      </div>
    </details>
  );
}

export function ArticleShare({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title, url: window.location.href }).catch(() => undefined);
    } else {
      await copy();
    }
  };

  const buttons = [
    { label: '分享', icon: Share2, action: share },
    { label: copied ? '已复制' : '复制链接', icon: copied ? Check : Link2, action: copy },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {buttons.map(({ label, icon: Icon, action }) => (
        <button
          key={label}
          type="button"
          onClick={() => void action()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--card)] px-3 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
