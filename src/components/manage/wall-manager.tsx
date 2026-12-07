'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, MessageSquareQuote, Pencil, Save, Trash2, X } from 'lucide-react';
import { adminFetch, UnauthorizedError } from '@/components/admin-gate';
import { uploadAdminFile } from '@/components/upload-client';
import { MAX_WALL_MEDIA, type WallMediaItem } from '@/lib/wall-media';

interface WallRecord {
  id: string;
  content: string;
  tag: string | null;
  media: WallMediaItem[] | null;
  created_at: string;
}

interface WallForm {
  id: string;
  content: string;
  tag: string;
  publishedAt: string;
  media: WallMediaItem[];
}

/** 把 Date 转成 <input type="datetime-local"> 需要的本地时间字符串 */
function toLocalInputValue(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const emptyForm = (): WallForm => ({
  id: '',
  content: '',
  tag: '',
  publishedAt: toLocalInputValue(new Date()),
  media: [],
});

const inputClass =
  'w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-[var(--primary)]/50 focus:outline-none';

const labelClass =
  'mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground';

function formatDate(value: string): string {
  return new Date(value).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function WallManager() {
  const [items, setItems] = useState<WallRecord[]>([]);
  const [form, setForm] = useState<WallForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/wall');
      const json = await res.json();
      if (json.success) setItems(json.data);
      else setError(json.error ?? '加载失败');
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setForm(emptyForm());
    setError('');
    setMessage('');
  };

  const startEdit = (item: WallRecord) => {
    setError('');
    setMessage('');
    setForm({
      id: item.id,
      content: item.content,
      tag: item.tag ?? '',
      publishedAt: toLocalInputValue(item.created_at),
      media: item.media ?? [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** 上传图片 / 视频到对象存储（10 年签名） */
  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || uploading) return;

    const room = MAX_WALL_MEDIA - form.media.length;
    if (room <= 0) {
      setError(`最多上传 ${MAX_WALL_MEDIA} 个附件`);
      return;
    }

    setUploading(true);
    setError('');
    setMessage('');

    const picked = Array.from(files).slice(0, room);
    const uploaded: WallMediaItem[] = [];

    try {
      for (const file of picked) {
        const { json } = await uploadAdminFile(file, 'wall');
        if (!json.success) throw new Error(json.error ?? '上传失败');
        if (!json.data) throw new Error('上传响应缺少文件信息');

        const contentType: string = json.data.content_type ?? file.type;
        uploaded.push({
          url: json.data.file_url as string,
          type: contentType.startsWith('video/') ? 'video' : 'image',
        });
      }

      setForm((prev) => ({
        ...prev,
        media: [...prev.media, ...uploaded].slice(0, MAX_WALL_MEDIA),
      }));
      setMessage(`已上传 ${uploaded.length} 个附件`);
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : err instanceof Error ? err.message : '上传失败');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeMedia = (index: number) => {
    setForm((prev) => ({ ...prev, media: prev.media.filter((_, i) => i !== index) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.content.trim()) {
      setError('吐槽内容不能为空');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        content: form.content.trim(),
        tag: form.tag.trim(),
        media: form.media,
        created_at: form.publishedAt ? new Date(form.publishedAt).toISOString() : undefined,
      };
      const res = await adminFetch(form.id ? `/api/wall/${form.id}` : '/api/wall', {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setMessage(form.id ? '已保存修改' : '已贴上墙');
        setForm(emptyForm());
        await load();
      } else {
        setError(json.error ?? '保存失败');
      }
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: WallRecord) => {
    const preview = item.content.length > 18 ? `${item.content.slice(0, 18)}…` : item.content;
    if (!window.confirm(`确认删除这条吐槽「${preview}」？该操作不可恢复。`)) return;
    setError('');
    setMessage('');
    try {
      const res = await adminFetch(`/api/wall/${item.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        setMessage('已删除');
        if (form.id === item.id) setForm(emptyForm());
        await load();
      } else {
        setError(json.error ?? '删除失败');
      }
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '删除失败');
    }
  };

  return (
    <div className="space-y-10">
      <form onSubmit={handleSubmit} className="glass-card rounded-lg p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-mono text-sm text-foreground">
            <MessageSquareQuote className="h-4 w-4 text-[var(--primary)]" />
            {form.id ? '编辑吐槽' : '贴一条吐槽'}
          </h2>
          {form.id && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-[var(--danger)]"
            >
              <X className="h-3.5 w-3.5" />
              取消编辑
            </button>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <label className={labelClass} htmlFor="wall-content">
              吐槽内容 *
            </label>
            <textarea
              id="wall-content"
              rows={3}
              className={`${inputClass} resize-y`}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="一句话就好，长了反而没劲"
            />
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="wall-published-at">
                发布时间
              </label>
              <input
                id="wall-published-at"
                type="datetime-local"
                className={inputClass}
                value={form.publishedAt}
                onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="wall-tag">
                标签（可选）
              </label>
              <input
                id="wall-tag"
                className={inputClass}
                value={form.tag}
                onChange={(e) => setForm({ ...form, tag: e.target.value })}
                placeholder="例如：调试 / 生活 / 甲方"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className={`${labelClass} mb-0`}>图片 / 视频（可选，最多 {MAX_WALL_MEDIA} 个）</span>
              <span className="font-mono text-[10px] text-muted-foreground/60">
                {form.media.length}/{MAX_WALL_MEDIA}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {form.media.map((item, index) => (
                <div
                  key={`${item.url}-${index}`}
                  className="group relative h-20 w-20 overflow-hidden rounded-md border border-white/10 bg-black/40"
                >
                  {item.type === 'video' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <video
                      src={`${item.url}#t=0.1`}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.url}
                      alt={`附件 ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(index)}
                    className="absolute right-0.5 top-0.5 rounded bg-black/70 p-1 text-white/70 transition-colors hover:text-[var(--danger)]"
                    aria-label="移除附件"
                  >
                    <X className="h-3 w-3" />
                  </button>
                  {item.type === 'video' && (
                    <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 font-mono text-[9px] tracking-wide text-[var(--primary)]">
                      VIDEO
                    </span>
                  )}
                </div>
              ))}

              {form.media.length < MAX_WALL_MEDIA && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-white/15 text-muted-foreground transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)] disabled:opacity-50"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  <span className="font-mono text-[9px]">{uploading ? '上传中' : '添加'}</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <p className="mt-1.5 font-mono text-[10px] text-muted-foreground/60">
              可一次多选；视频建议 50MB 以内
            </p>
          </div>

          {error && <p className="font-mono text-xs text-[var(--danger)]">{error}</p>}
          {message && <p className="font-mono text-xs text-[var(--primary)]">{message}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-5 py-2 font-mono text-xs text-[var(--primary)] transition-all hover:bg-[var(--primary)]/20 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {form.id ? '保存修改' : '贴上墙'}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={resetForm}
                className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                重置
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="glass-card rounded-lg p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-mono text-sm text-foreground">
            墙上的吐槽 <span className="text-[var(--primary)]">({items.length})</span>
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {'//'} latest first
          </span>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--primary)]" />
            LOADING...
          </div>
        ) : items.length === 0 ? (
          <p className="font-mono text-xs text-muted-foreground">墙上还是空的。</p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="group rounded-md border border-white/[0.06] bg-white/[0.02] p-4 transition-colors hover:border-[var(--primary)]/25"
              >
                <div className="flex items-start justify-between gap-4">
                  <p className="flex-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                    {item.content}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-[var(--accent)]"
                      aria-label="编辑"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-[var(--danger)]"
                      aria-label="删除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {item.media && item.media.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.media.slice(0, 6).map((m, i) =>
                      m.type === 'video' ? (
                        <video
                          key={`${m.url}-${i}`}
                          src={`${m.url}#t=0.1`}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-10 w-10 rounded border border-white/10 object-cover"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`${m.url}-${i}`}
                          src={m.url}
                          alt={`附件 ${i + 1}`}
                          className="h-10 w-10 rounded border border-white/10 object-cover"
                        />
                      )
                    )}
                    {item.media.length > 6 && (
                      <span className="flex h-10 items-center rounded border border-white/10 px-2 font-mono text-[10px] text-muted-foreground">
                        +{item.media.length - 6}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-2 flex items-center gap-3 font-mono text-[10px] tracking-wide text-muted-foreground">
                  {item.tag && <span className="text-[var(--accent)]/70">#{item.tag}</span>}
                  <span className="text-muted-foreground/60">{formatDate(item.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
