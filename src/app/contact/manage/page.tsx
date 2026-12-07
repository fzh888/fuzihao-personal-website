'use client';

import { useEffect, useState } from 'react';
import { ArticleManager } from '@/components/manage/article-manager';
import { CredentialManager } from '@/components/manage/credential-manager';
import { IntroManager } from '@/components/manage/intro-manager';
import { NoteManager } from '@/components/manage/note-manager';
import { TagManager } from '@/components/manage/tag-manager';
import { TimelineManager } from '@/components/manage/timeline-manager';
import { WallManager } from '@/components/manage/wall-manager';
import { AdminGate } from '@/components/admin-gate';
import { InviteCodeCard } from '@/components/invite-code-card';
import { SectionHeader } from '@/components/section-header';

const TABS = [
  { id: 'credentials', label: '奖项证书', hint: 'CREDENTIALS' },
  { id: 'notes', label: '学习笔记', hint: 'NOTES' },
  { id: 'timeline', label: '作品集', hint: 'PORTFOLIO' },
  { id: 'articles', label: '文章', hint: 'ARTICLES' },
  { id: 'wall', label: '吐槽墙', hint: 'WALL' },
  { id: 'intro', label: '自我介绍', hint: 'PROFILE' },
  { id: 'tags', label: '关于我标签', hint: 'STRENGTHS' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ManageCenterPage() {
  const [tab, setTab] = useState<TabId>('credentials');

  // 支持 ?tab=timeline / ?tab=articles 直达（旧管理页会重定向到这里）
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param && TABS.some((t) => t.id === param)) setTab(param as TabId);
  }, []);

  const changeTab = (id: TabId) => {
    setTab(id);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', id);
    window.history.replaceState(null, '', url.toString());
  };

  return (
    <div className="min-h-screen pt-24 pb-20">
      <div className="section-container">
        <AdminGate>
          <SectionHeader
            title="管理中心"
            subtitle="奖项证书、学习笔记、作品集、文章、吐槽墙、关于我——一个口令，七块后台"
            highlight="ADMIN"
          />

          <InviteCodeCard />

          {/* 分栏切换 */}
          <div className="mb-10 flex flex-wrap items-center gap-2 border-b border-white/[0.06] pb-4">
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => changeTab(item.id)}
                  className={`group flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-mono transition-all ${
                    active
                      ? 'border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)]'
                      : 'border-white/[0.06] bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground'
                  }`}
                >
                  <span className={`text-[10px] ${active ? 'text-[var(--primary)]/60' : 'text-white/25'}`}>
                    {'//'}
                  </span>
                  {item.label}
                  <span
                    className={`hidden text-[9px] tracking-[0.18em] sm:inline ${
                      active ? 'text-[var(--primary)]/40' : 'text-white/15'
                    }`}
                  >
                    {item.hint}
                  </span>
                </button>
              );
            })}
          </div>

          {tab === 'credentials' && <CredentialManager />}
          {tab === 'notes' && <NoteManager />}
          {tab === 'timeline' && <TimelineManager />}
          {tab === 'articles' && <ArticleManager />}
          {tab === 'wall' && <WallManager />}
          {tab === 'intro' && <IntroManager />}
          {tab === 'tags' && <TagManager />}
        </AdminGate>
      </div>
    </div>
  );
}
