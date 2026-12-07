'use client';

import { MarkdownRenderer } from '@/components/markdown-renderer';

/**
 * 后台 Markdown 预览：与 /articles/[id] 详情页共用同一套渲染器（GFM / GitHub 标准语法），
 * 保证「预览所见 = 前台所得」。
 */
export function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="font-mono text-sm text-muted-foreground">{'//'} 正文为空</p>;
  }
  return <MarkdownRenderer content={content} />;
}
