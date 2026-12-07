'use client';

import { motion } from 'framer-motion';
import { WallMedia } from '@/components/wall-media';
import type { WallMediaItem } from '@/lib/wall-media';

export interface WallPostItem {
  id: string;
  content: string;
  tag: string | null;
  media: WallMediaItem[];
  created_at: string;
}

/** 便签旋转：固定 pattern（不用随机数，避免 hydration 抖动），角度范围拉大更随性 */
const TILTS = [
  '-rotate-[2.2deg]',
  'rotate-[1.5deg]',
  '-rotate-[0.9deg]',
  'rotate-[2.6deg]',
  '-rotate-[1.8deg]',
  'rotate-[0.6deg]',
  '-rotate-[2.8deg]',
  'rotate-[2deg]',
];

/** 垂直错落：让每张卡不在同一水平线起步，像随手贴上去的 */
const OFFSETS = [
  'sm:mt-0',
  'sm:mt-6',
  'sm:mt-2',
  'sm:mt-9',
  'sm:mt-1',
  'sm:mt-5',
  'sm:mt-7',
  'sm:mt-3',
];

/** 水平参差：部分卡片轻微收窄，制造宽窄不一的贴墙感 */
const INSETS = ['', 'mx-0.5', '', 'ml-1.5', '', 'mr-1.5', 'mx-1', ''];

function formatDate(value: string): string {
  return new Date(value).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function WallList({ posts }: { posts: WallPostItem[] }) {
  return (
    <div className="columns-1 gap-5 sm:columns-2 sm:gap-6 lg:columns-4 [&>*]:mb-5 sm:[&>*]:mb-7">
      {posts.map((post, index) => {
        const tilt = TILTS[index % TILTS.length];
        const offset = OFFSETS[index % OFFSETS.length];
        const inset = INSETS[index % INSETS.length];

        return (
          <motion.article
            key={post.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.45, delay: (index % 6) * 0.05, ease: [0.16, 1, 0.3, 1] }}
            className={`break-inside-avoid ${offset}`}
          >
            <div
              className={`glass-card group relative block p-4 transition-transform duration-300 hover:z-10 hover:rotate-0 hover:-translate-y-1 ${tilt} ${inset}`}
            >
              <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em]">
                <span className="text-[var(--primary)]/70">
                  {'//'} {String(index + 1).padStart(2, '0')}
                </span>
                {post.tag ? (
                  <span className="rounded-sm border border-[var(--accent)]/25 px-1.5 py-0.5 text-[var(--accent)]/80">
                    {post.tag}
                  </span>
                ) : null}
              </div>

              {post.content ? (
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">
                  {post.content}
                </p>
              ) : null}

              <WallMedia media={post.media} />

              <div className="mt-3 flex items-center justify-end border-t border-white/[0.06] pt-2.5 font-mono text-[10px] tracking-wide">
                <span className="text-muted-foreground/60">{formatDate(post.created_at)}</span>
              </div>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
