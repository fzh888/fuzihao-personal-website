'use client';

import { useEffect, useState } from 'react';
import { FadeIn } from '@/components/fade-in';
import { GlitchText } from '@/components/glitch-text';
import { BootSequence } from '@/components/boot-sequence';
import { IterationSection } from '@/components/iteration-section';
import {
  ProjectTimeline,
  sortProjectsLatestFirst,
  type ProjectEntry,
} from '@/components/project-timeline';
import Link from 'next/link';
import {
  ArrowRight,
  FileText,
  FolderKanban,
  Lightbulb,
  Loader2,
} from 'lucide-react';

/** 首页三张入口卡：作品集（滚动到下方预览）/ 文章 / 简历（需邀请码） */
const entries = [
  {
    key: 'portfolio',
    icon: FolderKanban,
    title: '我的作品集',
    desc: '希望大家喜欢',
    href: '#portfolio',
  },
  {
    key: 'articles',
    icon: Lightbulb,
    title: '我的奇思妙想',
    desc: '记录随时冒出的灵感',
    href: '/articles',
  },
  {
    key: 'resume',
    icon: FileText,
    title: '我的个人简历',
    desc: '经历、项目与数据',
    href: '/work-diary',
  },
] as const;

const HOME_PROJECT_LIMIT = 8;

export default function HomePage() {
  const [booted, setBooted] = useState(false);
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [projectTotal, setProjectTotal] = useState(0);
  const [loadingProjects, setLoadingProjects] = useState(true);

  useEffect(() => {
    let alive = true;

    fetch(`/api/timeline?category=portfolio&page=1&pageSize=${HOME_PROJECT_LIMIT}`)
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: ProjectEntry[]; meta?: { total?: number } }) => {
        if (!alive) return;
        if (json?.success) {
          setProjects(sortProjectsLatestFirst(json.data ?? []));
          setProjectTotal(Number(json.meta?.total ?? json.data?.length ?? 0));
        }
      })
      .catch(() => {
        // 拉取失败时保持空态，不影响首屏
      })
      .finally(() => {
        if (alive) setLoadingProjects(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const latestProjects = projects;

  return (
    <>
      {/* Boot Sequence Animation */}
      {!booted && <BootSequence onComplete={() => setBooted(true)} />}

      <div className={booted ? 'opacity-100' : 'opacity-0'} style={{ transition: 'opacity 0.5s' }}>
        {/* ===== HERO: v0.0 INIT ===== */}
        <section className="min-h-[calc(100vh-24px)] flex items-center justify-center relative overflow-hidden">
          {/* Background glow effects */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[var(--primary)]/[0.03] rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[var(--accent)]/[0.03] rounded-full blur-3xl pointer-events-none" />

          <div className="section-container text-center relative z-10">
            <FadeIn delay={0.1}>
              <p className="text-[10px] font-mono text-[var(--primary)]/60 tracking-[0.3em] uppercase mb-2">
                &gt; system.init()
              </p>
            </FadeIn>

            <FadeIn delay={0.2}>
              <h1 className="text-5xl md:text-7xl lg:text-8xl mb-4">
                <span className="art-text">Banana</span>
              </h1>
            </FadeIn>

            <FadeIn delay={0.25}>
              <p className="text-[10px] font-mono text-white/20 tracking-widest mb-6">
                INFINITE PROGRESS ENGINE v∞
              </p>
            </FadeIn>

            <FadeIn delay={0.3}>
              <GlitchText
                as="p"
                className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-4 leading-relaxed"
              >
                有人和我一样吗？把一个事或物做出来会有种很强的爽感
              </GlitchText>
            </FadeIn>

            <FadeIn delay={0.4}>
              <p className="text-xs font-mono text-muted-foreground/40 mb-10">
                <span className="text-[var(--primary)]/40">$</span> role = &quot;我想要个和贾维斯一样的AI&quot;
              </p>
            </FadeIn>

            {/* 入口卡：作品集 / 奇思妙想 / 简历 */}
            <FadeIn delay={0.5}>
              <div className="mx-auto mb-12 grid max-w-3xl gap-3 sm:grid-cols-3">
                {entries.map((entry) => {
                  const cardClass =
                    'group glass-card neon-border flex items-center gap-3 px-4 py-3 text-left transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[var(--primary)]/40 hover:shadow-[0_0_24px_-8px_color-mix(in_srgb,var(--primary)_38%,transparent)]';
                  const inner = (
                    <>
                      <entry.icon
                        size={18}
                        className="shrink-0 text-[var(--primary)] transition-transform duration-300 group-hover:scale-110"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium transition-colors group-hover:text-[var(--primary)]">
                          {entry.title}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">{entry.desc}</div>
                      </div>
                    </>
                  );

                  if (entry.key === 'portfolio') {
                    return (
                      <a
                        key={entry.key}
                        href={entry.href}
                        onClick={(event) => {
                          event.preventDefault();
                          document
                            .getElementById('portfolio')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className={cardClass}
                      >
                        {inner}
                      </a>
                    );
                  }

                  return (
                    <Link key={entry.key} href={entry.href} className={cardClass}>
                      {inner}
                    </Link>
                  );
                })}
              </div>
            </FadeIn>

            {/* CTA */}
            <FadeIn delay={0.6}>
              <div className="flex flex-wrap justify-center gap-4">
                <Link
                  href="/articles"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[var(--primary)]/10 border border-[var(--primary)]/30 text-[var(--primary)] font-mono text-sm hover:bg-[var(--primary)]/20 transition-all hover:shadow-[0_0_20px_rgba(var(--primary-rgb),0.15)]"
                >
                  <span>&gt;</span> 查看博客
                  <ArrowRight size={16} />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-white/10 text-sm font-mono text-muted-foreground hover:border-[var(--accent)]/30 hover:text-[var(--accent)] transition-all"
                >
                  <span>&gt;</span> 关于我
                </Link>
              </div>
            </FadeIn>
          </div>
        </section>

        {/* ===== 作品项目预览（首屏以下） ===== */}
        <section id="portfolio" className="section-container scroll-mt-24 pb-24 pt-12">
          <IterationSection version="v∞.1" label="PORTFOLIO // 作品项目">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] tracking-wider text-[#94a3b8]/50">
                LATEST {String(latestProjects.length).padStart(2, '0')} / {String(projectTotal).padStart(2, '0')}
              </span>
            </div>

            {loadingProjects ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--primary)]" />
              </div>
            ) : latestProjects.length === 0 ? (
              <div className="glass-card p-10 text-center">
                <p className="font-mono text-sm text-[#94a3b8]">{'// 作品项目还在整理中'}</p>
              </div>
            ) : (
              <ProjectTimeline entries={latestProjects} layout="rail" />
            )}

            <div className="mt-12 flex justify-center">
              <Link
                href="/portfolio"
                className="group inline-flex items-center gap-2 rounded border border-white/10 bg-white/[0.03] px-5 py-2 font-mono text-[11px] tracking-wider text-[#94a3b8] transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)]"
              >
                查看全部
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </IterationSection>
        </section>
      </div>
    </>
  );
}
