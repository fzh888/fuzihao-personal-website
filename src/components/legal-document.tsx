import type { ReactNode } from 'react';
import Link from 'next/link';
import { SectionHeader } from '@/components/section-header';

interface LegalSection {
  title: string;
  content: ReactNode;
}

interface LegalDocumentProps {
  highlight: string;
  title: string;
  subtitle: string;
  updatedAt: string;
  intro: ReactNode;
  sections: LegalSection[];
}

export function LegalDocument({
  highlight,
  title,
  subtitle,
  updatedAt,
  intro,
  sections,
}: LegalDocumentProps) {
  return (
    <main className="min-h-screen px-4 pb-24 pt-24">
      <div className="mx-auto max-w-4xl">
        <SectionHeader title={title} subtitle={subtitle} highlight={highlight} />

        <article className="relative overflow-hidden rounded-xl border border-white/[0.07] bg-[var(--card)]/85 p-5 shadow-2xl shadow-black/20 backdrop-blur-md md:p-9">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--primary)]/50 to-transparent" />

          <div className="mb-8 flex flex-col gap-2 border-b border-white/[0.06] pb-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono tracking-[0.08em]">
              OPERATOR <span className="text-[var(--primary)]">Banana</span>
            </span>
            <span className="font-mono text-white/35">最后更新：{updatedAt}</span>
          </div>

          <div className="mb-9 rounded-lg border border-[var(--accent)]/15 bg-[var(--accent)]/[0.035] p-4 text-sm leading-7 text-muted-foreground md:p-5">
            {intro}
          </div>

          <div className="space-y-9">
            {sections.map((section, index) => (
              <section key={section.title} className="scroll-mt-28">
                <div className="mb-3 flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs text-[var(--primary)]/65">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h2 className="text-base font-semibold tracking-tight text-foreground md:text-lg">
                    {section.title}
                  </h2>
                </div>
                <div className="space-y-3 pl-0 text-sm leading-7 text-muted-foreground sm:pl-7">
                  {section.content}
                </div>
              </section>
            ))}
          </div>

          <nav
            aria-label="法律与隐私页面"
            className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/[0.06] pt-6 text-xs font-mono"
          >
            <Link
              href="/privacy"
              className="text-muted-foreground transition-colors hover:text-[var(--primary)]"
            >
              隐私说明
            </Link>
            <Link
              href="/terms"
              className="text-muted-foreground transition-colors hover:text-[var(--primary)]"
            >
              网站条款
            </Link>
            <a
              href="mailto:fuzihao888@qq.com"
              className="text-muted-foreground transition-colors hover:text-[var(--primary)]"
            >
              fuzihao888@qq.com
            </a>
          </nav>
        </article>
      </div>
    </main>
  );
}
