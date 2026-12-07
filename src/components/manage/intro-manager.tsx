'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Eye, FileUp, RotateCcw, Save, Trash2 } from 'lucide-react';
import { IterationSection } from '@/components/iteration-section';
import { adminFetch, clearPass, UnauthorizedError } from '@/components/admin-gate';
import {
  DEFAULT_PROFILE_INTRO,
  MAX_INTRO_LENGTH,
  splitIntroParagraphs,
  tokenizeIntroLine,
} from '@/lib/profile-intro';

const MAX_UPLOAD_BYTES = 512 * 1024;

export function IntroManager() {
  const [content, setContent] = useState('');
  const [initialContent, setInitialContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUnauthorized = useCallback(() => {
    clearPass();
    window.location.reload();
  }, []);

  const fetchIntro = useCallback(async () => {
    try {
      const res = await fetch('/api/profile-intro', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        const text = typeof json.data?.content === 'string' ? json.data.content : '';
        setContent(text);
        setInitialContent(text);
        setUpdatedAt(json.data?.updated_at ?? null);
      }
    } catch (err) {
      console.error('Failed to fetch profile intro:', err);
      setError('读取失败，请刷新重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIntro();
  }, [fetchIntro]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await adminFetch('/api/profile-intro', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error ?? '保存失败');
        return;
      }
      setInitialContent(content);
      setUpdatedAt(json.data?.updated_at ?? null);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      setError('保存失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  };

  /** 从本地文本文件导入到编辑器（只读取文字，不写入对象存储） */
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_UPLOAD_BYTES) {
      setError('文件过大，请导入 512KB 以内的 .txt / .md 文本');
      return;
    }

    try {
      const text = await file.text();
      setContent(text.replace(/\r\n/g, '\n').slice(0, MAX_INTRO_LENGTH));
      setError(null);
    } catch (err) {
      console.error('Failed to read file:', err);
      setError('文件读取失败，请重试');
    }
  };

  const dirty = content !== initialContent;
  const paragraphs = useMemo(() => splitIntroParagraphs(content), [content]);
  const overLimit = content.length > MAX_INTRO_LENGTH;

  return (
    <IterationSection version="v1.0" label="MANAGE_PROFILE_INTRO">
      <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-8">
        {/* 编辑器 */}
        <div className="glass-card neon-border p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em]">
              &gt; PROFILE_INTRO
            </h3>
            <span
              className={`text-[10px] font-mono tracking-[0.15em] ${
                overLimit ? 'text-[var(--danger)]' : 'text-white/30'
              }`}
            >
              {content.length} / {MAX_INTRO_LENGTH}
            </span>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={12}
            spellCheck={false}
            placeholder="写你的自我介绍…（空一行分段，**文字** 表示加粗强调）"
            className="w-full bg-black/40 border border-white/[0.06] rounded-md px-3 py-3 text-sm leading-relaxed font-mono text-white placeholder:text-white/20 focus:border-[var(--primary)]/40 focus:outline-none transition-colors resize-y"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || overLimit || !dirty}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)] font-mono text-xs hover:bg-[var(--primary)]/20 disabled:cursor-not-allowed disabled:opacity-40 transition-all"
            >
              <Save size={14} />
              {saving ? '保存中…' : dirty ? '保存自我介绍' : '已保存'}
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-white/[0.08] bg-white/[0.02] text-muted-foreground font-mono text-xs hover:border-[var(--accent)]/40 hover:text-[var(--accent)] transition-all"
            >
              <FileUp size={14} /> 导入 .txt / .md
            </button>

            <button
              type="button"
              onClick={() => setContent(DEFAULT_PROFILE_INTRO)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-white/[0.08] bg-white/[0.02] text-muted-foreground font-mono text-xs hover:border-white/25 hover:text-foreground transition-all"
            >
              <RotateCcw size={14} /> 填入默认文案
            </button>

            <button
              type="button"
              onClick={() => setContent('')}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-white/[0.08] bg-white/[0.02] text-muted-foreground font-mono text-xs hover:border-[var(--danger)]/40 hover:text-[var(--danger)] transition-all"
            >
              <Trash2 size={14} /> 清空
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.markdown,text/plain,text/markdown"
              className="hidden"
              onChange={handleImport}
            />
          </div>

          {saved && (
            <p className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--primary)]">
              <CheckCircle2 size={12} /> 已保存，前台「关于我」页已同步
            </p>
          )}
          {error && <p className="text-[11px] font-mono text-[var(--danger)] leading-relaxed">{error}</p>}
          {!error && !saved && dirty && (
            <p className="text-[11px] font-mono text-[var(--warn)]/80">有未保存的修改</p>
          )}

          <div className="space-y-1 border-t border-white/[0.06] pt-3">
            <p className="text-[10px] font-mono text-white/25 leading-relaxed">
              {'//'} 全站只有一个自我介绍栏位，这里只会覆盖它，不会新增第二条。
            </p>
            <p className="text-[10px] font-mono text-white/25 leading-relaxed">
              {'//'} 空一行分段；<span className="text-white/40">**文字**</span> 表示白色加粗强调；
              Banana 会自动识别为品牌词（主色等宽）。
            </p>
            <p className="text-[10px] font-mono text-white/25 leading-relaxed">
              {'//'} 保存空内容即回退到站点默认文案。
              {updatedAt && ` 最近更新：${new Date(updatedAt).toLocaleString('zh-CN')}`}
            </p>
          </div>
        </div>

        {/* 实时预览 */}
        <div className="glass-card neon-border p-6 lg:sticky lg:top-24 h-fit">
          <h3 className="mb-4 flex items-center gap-2 text-[10px] font-mono text-[var(--accent)]/70 uppercase tracking-[0.2em]">
            <Eye size={12} /> &gt; PREVIEW
          </h3>

          {loading ? (
            <p className="py-8 text-center text-xs font-mono text-muted-foreground">loading...</p>
          ) : paragraphs.length === 0 ? (
            <p className="py-8 text-center text-xs font-mono text-muted-foreground">
              内容为空，前台将展示默认文案
            </p>
          ) : (
            <div className="space-y-3">
              {paragraphs.map((paragraph, index) => (
                <p
                  key={`${index}-${paragraph.slice(0, 12)}`}
                  className="text-sm leading-relaxed text-muted-foreground"
                >
                  {tokenizeIntroLine(paragraph.replace(/\n/g, ' ')).map((token, tokenIndex) => {
                    if (token.brand) {
                      return (
                        <span
                          key={tokenIndex}
                          className="text-[var(--primary)] font-mono"
                        >
                          {token.text}
                        </span>
                      );
                    }
                    if (token.bold) {
                      return (
                        <strong key={tokenIndex} className="font-semibold text-foreground">
                          {token.text}
                        </strong>
                      );
                    }
                    return <span key={tokenIndex}>{token.text}</span>;
                  })}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </IterationSection>
  );
}
