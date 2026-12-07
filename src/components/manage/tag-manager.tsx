'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Tags, Trash2, X } from 'lucide-react';
import { IterationSection } from '@/components/iteration-section';
import { adminFetch, clearPass, UnauthorizedError } from '@/components/admin-gate';

interface ProfileTag {
  id: string;
  label: string;
  sort_order: number;
  created_at: string;
}

const MAX_LABEL = 60;

export function TagManager() {
  const [tags, setTags] = useState<ProfileTag[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');

  const handleUnauthorized = useCallback(() => {
    clearPass();
    window.location.reload();
  }, []);

  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch('/api/profile-tags', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) setTags(json.data as ProfileTag[]);
    } catch (err) {
      console.error('Failed to fetch profile tags:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  /** 批量添加：支持逗号 / 中文逗号 / 分号 / 换行分隔一次录入多个 */
  const handleAdd = async () => {
    const labels = Array.from(
      new Set(
        input
          .split(/[,，;；\n]+/)
          .map((item) => item.trim())
          .filter(Boolean)
      )
    );

    if (labels.length === 0) {
      setError('请先输入标签内容');
      return;
    }

    setSaving(true);
    setError(null);
    const failed: string[] = [];

    try {
      for (const label of labels) {
        if (label.length > MAX_LABEL) {
          failed.push(`${label}（超过 ${MAX_LABEL} 字）`);
          continue;
        }
        const res = await adminFetch('/api/profile-tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label }),
        });
        const json = await res.json();
        if (!json.success) failed.push(`${label}（${json.error ?? '添加失败'}）`);
      }

      setInput('');
      await fetchTags();
      if (failed.length > 0) setError(`以下标签未添加：${failed.join('、')}`);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      setError('添加失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  };

  const handleRename = async (id: string) => {
    const label = editingLabel.trim();
    if (!label) return;
    setSaving(true);
    setError(null);
    try {
      const res = await adminFetch(`/api/profile-tags/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error ?? '保存失败');
        return;
      }
      setEditingId(null);
      setEditingLabel('');
      await fetchTags();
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

  const handleDelete = async (id: string, label: string) => {
    if (!confirm(`确认删除标签「${label}」？`)) return;
    setError(null);
    try {
      const res = await adminFetch(`/api/profile-tags/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) {
        setError(json.error ?? '删除失败');
        return;
      }
      await fetchTags();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      setError('删除失败，请稍后重试');
    }
  };

  /** 上移 / 下移：本地先换位给出即时反馈，再把完整顺序写回服务端 */
  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= tags.length) return;

    const next = [...tags];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setTags(next);
    setError(null);

    try {
      const res = await adminFetch('/api/profile-tags', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: next.map((tag) => tag.id) }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error ?? '顺序保存失败，请刷新后重试');
        await fetchTags();
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      setError('顺序保存失败，请刷新后重试');
      await fetchTags();
    }
  };

  const counter = useMemo(() => String(tags.length).padStart(2, '0'), [tags.length]);

  return (
    <IterationSection version="v1.0" label="MANAGE_PROFILE_TAGS">
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-8">
        {/* 添加表单 */}
        <div className="glass-card neon-border p-6 space-y-4 h-fit">
          <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em]">
            &gt; NEW_STRENGTH
          </h3>

          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1 block">
              {'// LABEL'}
            </label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              rows={3}
              placeholder="例：Premiere Pro（回车添加，可用逗号/换行一次录入多个）"
              className="w-full bg-black/40 border border-white/[0.06] rounded-md px-3 py-2 text-sm font-mono text-white placeholder:text-white/20 focus:border-[var(--primary)]/40 focus:outline-none transition-colors resize-none"
            />
            <p className="mt-1 text-[10px] font-mono text-white/25">
              单个标签 ≤ {MAX_LABEL} 字 · 重复标签会自动拒绝
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={saving || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)] font-mono text-xs hover:bg-[var(--primary)]/20 disabled:cursor-not-allowed disabled:opacity-40 transition-all"
            >
              <Plus size={14} />
              {saving ? '提交中…' : '添加标签'}
            </button>
            {input.trim() && (
              <button
                type="button"
                onClick={() => setInput('')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-white/[0.06] bg-white/[0.02] text-muted-foreground font-mono text-xs hover:border-white/20 hover:text-foreground transition-all"
              >
                <X size={12} /> 清空
              </button>
            )}
          </div>

          {error && (
            <p className="text-[11px] font-mono text-[var(--danger)] leading-relaxed">{error}</p>
          )}
        </div>

        {/* 标签列表 */}
        <div className="glass-card neon-border p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="text-[10px] font-mono text-[var(--accent)]/70 uppercase tracking-[0.2em] flex items-center gap-2">
              <Tags size={12} /> &gt; STRENGTHS
            </h3>
            <span className="text-[10px] font-mono text-white/30 tracking-[0.2em]">
              TOTAL {counter}
            </span>
          </div>

          {loading ? (
            <p className="text-xs font-mono text-muted-foreground py-8 text-center">loading...</p>
          ) : tags.length === 0 ? (
            <p className="text-xs font-mono text-muted-foreground py-8 text-center">
              还没有标签，左侧添加第一个
            </p>
          ) : (
            <ul className="space-y-2">
              {tags.map((tag, index) => {
                const editing = editingId === tag.id;
                return (
                  <li
                    key={tag.id}
                    className="group flex items-center gap-3 rounded-md border border-white/[0.06] bg-white/[0.02] px-3 py-2 transition-colors hover:border-[var(--primary)]/30"
                  >
                    <span className="text-[10px] font-mono text-white/25 w-6 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    {editing ? (
                      <input
                        autoFocus
                        value={editingLabel}
                        onChange={(e) => setEditingLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRename(tag.id);
                          if (e.key === 'Escape') {
                            setEditingId(null);
                            setEditingLabel('');
                          }
                        }}
                        className="flex-1 min-w-0 bg-black/50 border border-[var(--primary)]/40 rounded px-2 py-1 text-xs font-mono text-white focus:outline-none"
                      />
                    ) : (
                      <span className="flex-1 min-w-0 truncate text-xs font-mono text-[var(--primary)]/85">
                        {tag.label}
                      </span>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {editing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRename(tag.id)}
                            title="保存"
                            className="p-1.5 rounded border border-[var(--primary)]/30 text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-colors"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditingLabel('');
                            }}
                            title="取消"
                            className="p-1.5 rounded border border-white/[0.08] text-muted-foreground hover:border-white/25 hover:text-foreground transition-colors"
                          >
                            <X size={12} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleMove(index, -1)}
                            disabled={index === 0}
                            title="上移"
                            className="p-1.5 rounded border border-white/[0.08] text-muted-foreground hover:border-[var(--accent)]/40 hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-25 transition-colors"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(index, 1)}
                            disabled={index === tags.length - 1}
                            title="下移"
                            className="p-1.5 rounded border border-white/[0.08] text-muted-foreground hover:border-[var(--accent)]/40 hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-25 transition-colors"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(tag.id);
                              setEditingLabel(tag.label);
                            }}
                            title="编辑"
                            className="p-1.5 rounded border border-white/[0.08] text-muted-foreground hover:border-[var(--primary)]/40 hover:text-[var(--primary)] transition-colors"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tag.id, tag.label)}
                            title="删除"
                            className="p-1.5 rounded border border-white/[0.08] text-muted-foreground hover:border-[var(--danger)]/40 hover:text-[var(--danger)] transition-colors"
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-4 text-[10px] font-mono text-white/25 leading-relaxed">
            这里维护的是「关于我」（/contact）页面 PROFILE 卡片里 STRENGTHS 的标签，顺序即前台展示顺序。
          </p>
        </div>
      </div>
    </IterationSection>
  );
}
