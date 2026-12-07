'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  FileCode2,
  FileUp,
  GitCommitHorizontal,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { adminFetch, UnauthorizedError } from '@/components/admin-gate';
import { uploadAdminFile } from '@/components/upload-client';
import { MarkdownPreview } from '@/components/markdown-preview';
import { describeDocument, parseMarkdownArticle } from '@/lib/markdown-doc';
import { diffLines, diffStat, type DiffLine } from '@/lib/diff';

interface ArticleRecord {
  id: string;
  title: string;
  summary: string | null;
  tags: string | null;
  status: string;
  published_at: string;
  created_at: string;
  updated_at: string | null;
}

interface StagedFile {
  name: string;
  size: number;
  raw: string;
}

interface BaseArticle {
  id: string;
  title: string;
  summary: string;
  tags: string;
  content: string;
  status: string;
  coverUrl: string;
  publishedAt: string;
}

/** 文章元信息：md 解析后自动填充，允许在提交前手动修正 */
interface ArticleMeta {
  title: string;
  summary: string;
  tags: string;
  coverUrl: string;
  /** datetime-local 值，形如 2026-11-14T17:00 */
  publishedAt: string;
}

const EMPTY_META: ArticleMeta = {
  title: '',
  summary: '',
  tags: '',
  coverUrl: '',
  publishedAt: '',
};

/** ISO 时间 → datetime-local 可用的本地时间字符串 */
function toLocalInput(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const inputClass =
  'w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-[var(--primary)]/50 focus:outline-none';

const MAX_FILE_BYTES = 512 * 1024;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

/** 已有文章的正文 → 可对比的完整 markdown（补回标题行） */
function articleToMarkdown(article: BaseArticle): string {
  const head = `# ${article.title}`;
  return article.content ? `${head}\n\n${article.content}` : head;
}

const GUTTER = 'w-10 shrink-0 select-none border-r border-white/[0.06] pr-1.5 text-right';

function DiffRow({ line }: { line: DiffLine }) {
  const tone =
    line.type === 'add'
      ? 'bg-[var(--primary)]/[0.07] text-[var(--primary)]'
      : line.type === 'del'
        ? 'bg-[var(--danger)]/[0.07] text-[var(--danger)]'
        : 'text-muted-foreground/80';
  const sign = line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' ';
  return (
    <div className={`flex font-mono text-[11px] leading-[1.65] ${tone}`}>
      <span className={`${GUTTER} text-muted-foreground/35`}>{line.oldNo ?? ''}</span>
      <span className={`${GUTTER} text-muted-foreground/35`}>{line.newNo ?? ''}</span>
      <span className="w-4 shrink-0 select-none text-center opacity-70">{sign}</span>
      <span className="whitespace-pre-wrap break-all pr-3">{line.text || ' '}</span>
    </div>
  );
}

export function ArticleManager() {
  const router = useRouter();
  const [items, setItems] = useState<ArticleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [staged, setStaged] = useState<StagedFile | null>(null);
  const [base, setBase] = useState<BaseArticle | null>(null);
  const [meta, setMeta] = useState<ArticleMeta>(EMPTY_META);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [publishState, setPublishState] = useState<'published' | 'draft'>('published');
  const [view, setView] = useState<'diff' | 'preview'>('diff');
  const [dragging, setDragging] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [loadingBase, setLoadingBase] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/articles?scope=all');
      const json = await res.json();
      if (json.success) setItems(json.data as ArticleRecord[]);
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

  const parsed = useMemo(
    () => (staged ? parseMarkdownArticle(staged.raw, staged.name) : null),
    [staged]
  );

  const docInfo = useMemo(() => (staged ? describeDocument(staged.raw) : null), [staged]);

  const baseMarkdown = useMemo(() => (base ? articleToMarkdown(base) : ''), [base]);

  const diff = useMemo(
    () => (staged ? diffLines(baseMarkdown, staged.raw) : []),
    [baseMarkdown, staged]
  );

  const stat = useMemo(() => diffStat(diff), [diff]);

  const resetStaged = () => {
    setStaged(null);
    setBase(null);
    setMeta(EMPTY_META);
    setCommitMessage('');
    setPublishState('published');
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const readFile = useCallback(async (file: File) => {
    setError('');
    setMessage('');

    if (!/\.(md|markdown)$/i.test(file.name)) {
      setError('只支持 .md / .markdown 文件');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(`文件过大（${formatSize(file.size)}），上限 ${formatSize(MAX_FILE_BYTES)}`);
      return;
    }

    try {
      const raw = await file.text();
      setStaged({ name: file.name, size: file.size, raw });
      const doc = parseMarkdownArticle(raw, file.name);
      setMeta({ ...EMPTY_META, title: doc.title, summary: doc.summary, tags: doc.tags });
      setView('diff');
    } catch {
      setError('文件读取失败');
    }
  }, []);

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  const startFromArticle = async (id: string) => {
    setError('');
    setMessage('');
    setLoadingBase(id);
    try {
      const res = await adminFetch(`/api/articles/${id}`);
      const json = await res.json();
      if (!json.success) {
        setError(json.error ?? '读取失败');
        return;
      }
      const data = json.data as {
        id: string;
        title: string;
        summary: string | null;
        tags: string | null;
        content: string | null;
        status: string;
        cover_url: string | null;
        published_at: string;
      };
      const record: BaseArticle = {
        id: data.id,
        title: data.title,
        summary: data.summary ?? '',
        tags: data.tags ?? '',
        content: data.content ?? '',
        status: data.status,
        coverUrl: data.cover_url ?? '',
        publishedAt: data.published_at ?? '',
      };
      setBase(record);
      setStaged({ name: `${data.title}.md`, size: articleToMarkdown(record).length, raw: articleToMarkdown(record) });
      setMeta({
        title: record.title,
        summary: record.summary,
        tags: record.tags,
        coverUrl: record.coverUrl,
        publishedAt: toLocalInput(record.publishedAt),
      });
      setCommitMessage(`docs(article): 更新《${data.title}》`);
      setPublishState(data.status === 'draft' ? 'draft' : 'published');
      setView('diff');
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '读取失败');
    } finally {
      setLoadingBase(null);
    }
  };

  const commit = async () => {
    if (!staged || !parsed || committing) return;
    if (!commitMessage.trim()) {
      setError('请填写 commit message');
      return;
    }
    const finalTitle = meta.title.trim() || parsed.title;
    if (!finalTitle.trim()) {
      setError('无法确定文章标题：请在 md 里写一行「# 标题」或添加 front-matter');
      return;
    }

    setCommitting(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        title: finalTitle,
        summary: meta.summary,
        tags: meta.tags,
        cover_url: meta.coverUrl,
        content: parsed.content,
        status: publishState,
        ...(meta.publishedAt ? { published_at: new Date(meta.publishedAt).toISOString() } : {}),
      };
      const res = await adminFetch(
        base ? `/api/articles/${base.id}` : '/api/articles',
        {
          method: base ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!json.success) {
        setError(json.error ?? '提交失败');
        return;
      }

      const id = (json.data as { id?: string } | undefined)?.id ?? base?.id ?? '';
      setMessage(
        `${base ? '更新' : '创建'}成功 · ${commitMessage.trim()}${id ? ` · ${id.slice(0, 7)}` : ''}`
      );
      setStaged(null);
      setBase(null);
      setMeta(EMPTY_META);
      setCommitMessage('');
      if (fileRef.current) fileRef.current.value = '';
      await load();
      router.refresh();
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '提交失败');
    } finally {
      setCommitting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`确认删除《${title}》？该操作不可恢复。`)) return;
    setError('');
    setMessage('');
    try {
      const res = await adminFetch(`/api/articles/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        setMessage('已删除');
        if (base?.id === id) resetStaged();
        await load();
        router.refresh();
      } else {
        setError(json.error ?? '删除失败');
      }
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '删除失败');
    }
  };

  const metaChanged = useMemo(() => {
    if (!base) return true;
    return (
      meta.title !== base.title ||
      meta.summary !== base.summary ||
      meta.tags !== base.tags ||
      meta.coverUrl !== base.coverUrl ||
      (Boolean(meta.publishedAt) && meta.publishedAt !== toLocalInput(base.publishedAt))
    );
  }, [base, meta]);

  const changed =
    Boolean(staged) &&
    (diff.some((line) => line.type !== 'ctx') || !base || metaChanged);
  const canCommit =
    Boolean(staged && parsed && commitMessage.trim() && changed) && !committing;

  const uploadCover = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingCover(true);
    try {
      const { json } = await uploadAdminFile(file, 'articles');
      if (json.success) {
        const uploaded = json.data;
        if (!uploaded) throw new Error('上传响应缺少文件信息');
        setMeta((prev) => ({ ...prev, coverUrl: uploaded.file_url }));
      } else {
        setError(json.error ?? '封面上传失败');
      }
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '封面上传失败');
    } finally {
      setUploadingCover(false);
      if (coverRef.current) coverRef.current.value = '';
    }
  };

  return (
    <div className="space-y-8">
      {/* 顶部：仓库状态 */}
      <div className="glass-card rounded-lg">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/[0.06] px-5 py-3 font-mono text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 text-[var(--primary)]">
            <GitCommitHorizontal className="h-3.5 w-3.5" />
            ARTICLE COMMIT
          </span>
          <span>branch: main</span>
          <span>remote: articles</span>
          <span className="ml-auto">
            tracking {items.length} file{items.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="space-y-5 p-5">
          {/* 文件选择 */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                {'//'} 1. 选择 Markdown 文件
              </span>
              {staged && (
                <button
                  type="button"
                  onClick={resetStaged}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground transition-colors hover:text-[var(--danger)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  重置
                </button>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".md,.markdown,text/markdown"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) readFile(file);
              }}
            />

            {!staged ? (
              <div
                ref={dropRef}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-10 text-center transition-colors ${
                  dragging
                    ? 'border-[var(--primary)]/70 bg-[var(--primary)]/[0.06]'
                    : 'border-white/15 bg-white/[0.02] hover:border-[var(--primary)]/40 hover:bg-white/[0.04]'
                }`}
              >
                <UploadCloud
                  className={`h-6 w-6 ${dragging ? 'text-[var(--primary)]' : 'text-muted-foreground'}`}
                />
                <p className="font-mono text-xs text-foreground">
                  拖拽 .md 文件到这里，或<span className="text-[var(--primary)]"> 点击选择</span>
                </p>
                <p className="font-mono text-[10px] text-muted-foreground">
                  支持 .md / .markdown，单文件上限 {formatSize(MAX_FILE_BYTES)}
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-md border border-white/10 bg-[var(--background-deep)]">
                <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-3 py-2 font-mono text-[11px]">
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span className="text-foreground">{staged.name}</span>
                  <span className="text-muted-foreground">{formatSize(staged.size)}</span>
                  <span className="ml-auto flex items-center gap-3">
                    <span className="inline-flex items-center gap-0.5 text-[var(--primary)]">
                      <Plus className="h-3 w-3" />
                      {stat.added}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[var(--danger)]">
                      <Minus className="h-3 w-3" />
                      {stat.removed}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[var(--primary)]"
                  >
                    <FileUp className="h-3 w-3" />
                    换一个
                  </button>
                </div>

                <div className="max-h-[420px] overflow-auto">
                  {diff.map((line, index) => (
                    <DiffRow key={index} line={line} />
                  ))}
                </div>
              </div>
            )}

            {base && (
              <p className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-[var(--accent)]">
                <GitCommitHorizontal className="h-3 w-3" />
                正在与已有文章《{base.title}》对比，提交将覆盖该文章
                <button
                  type="button"
                  onClick={() => {
                    setBase(null);
                    setCommitMessage('');
                    setMeta((prev) => ({ ...prev, coverUrl: '', publishedAt: '' }));
                  }}
                  className="ml-1 inline-flex items-center gap-0.5 text-muted-foreground underline-offset-2 transition-colors hover:text-[var(--danger)] hover:underline"
                >
                  <X className="h-3 w-3" />
                  改为新建
                </button>
              </p>
            )}
          </div>

          {/* 文章属性：自动填充，可手动修正 */}
          {parsed && (
            <div className="rounded-md border border-white/[0.08] bg-white/[0.02] p-4">
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {'//'} 2. 文章属性
                </p>
                <span className="font-mono text-[10px] text-[var(--primary)]/70">
                  已按 md 自动填充，可修改
                </span>
                <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                  {docInfo?.lines ?? 0} 行 · {docInfo?.chars ?? 0} 字 ·{' '}
                  {parsed.hasFrontMatter ? 'front-matter 已读取' : '无 front-matter'}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[10px] text-muted-foreground" htmlFor="article-title">
                    title
                  </label>
                  <input
                    id="article-title"
                    className={inputClass}
                    value={meta.title}
                    onChange={(event) => setMeta((prev) => ({ ...prev, title: event.target.value }))}
                    placeholder="文章标题"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[10px] text-muted-foreground" htmlFor="article-summary">
                    summary
                  </label>
                  <textarea
                    id="article-summary"
                    rows={2}
                    className={`${inputClass} resize-y`}
                    value={meta.summary}
                    onChange={(event) => setMeta((prev) => ({ ...prev, summary: event.target.value }))}
                    placeholder="文章摘要（列表页展示）"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] text-muted-foreground" htmlFor="article-tags">
                    tags
                  </label>
                  <input
                    id="article-tags"
                    className={inputClass}
                    value={meta.tags}
                    onChange={(event) => setMeta((prev) => ({ ...prev, tags: event.target.value }))}
                    placeholder="技术, 随笔"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] text-muted-foreground" htmlFor="article-date">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3 w-3" />
                      published_at
                    </span>
                  </label>
                  <input
                    id="article-date"
                    type="datetime-local"
                    className={inputClass}
                    value={meta.publishedAt}
                    onChange={(event) => setMeta((prev) => ({ ...prev, publishedAt: event.target.value }))}
                  />
                </div>

                <div className="sm:col-span-2">
                  <span className="mb-1 block font-mono text-[10px] text-muted-foreground">cover</span>
                  <input
                    ref={coverRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={uploadCover}
                  />
                  {meta.coverUrl ? (
                    <div className="flex items-start gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={meta.coverUrl}
                        alt="封面前预览"
                        className="h-20 w-32 rounded border border-white/10 object-cover"
                      />
                      <div className="flex flex-col gap-2 font-mono text-[10px]">
                        <button
                          type="button"
                          onClick={() => coverRef.current?.click()}
                          className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[var(--primary)]"
                        >
                          <ImagePlus className="h-3 w-3" />
                          重新上传
                        </button>
                        <button
                          type="button"
                          onClick={() => setMeta((prev) => ({ ...prev, coverUrl: '' }))}
                          className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[var(--danger)]"
                        >
                          <X className="h-3 w-3" />
                          移除封面
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => coverRef.current?.click()}
                      disabled={uploadingCover}
                      className="inline-flex items-center gap-2 rounded-md border border-dashed border-white/15 bg-white/[0.02] px-3 py-2 font-mono text-[10px] text-muted-foreground transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)] disabled:opacity-50"
                    >
                      {uploadingCover ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3 w-3" />
                      )}
                      上传封面图（可选）
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-3 font-mono text-[10px] text-muted-foreground/70">
                标题优先取 front-matter 的 title，其次文件内第一个「# 一级标题」，最后用文件名兜底
              </p>
            </div>
          )}

          {/* 预览切换 */}
          {staged && parsed && (
            <div>
              <div className="mb-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView('diff')}
                  className={`rounded border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    view === 'diff'
                      ? 'border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)]'
                      : 'border-white/10 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {'//'} diff
                </button>
                <button
                  type="button"
                  onClick={() => setView('preview')}
                  className={`rounded border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    view === 'preview'
                      ? 'border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)]'
                      : 'border-white/10 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {'//'} preview
                </button>
                {!changed && (
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    与原文无差异
                  </span>
                )}
              </div>

              <div className="max-h-[460px] overflow-auto rounded-md border border-white/10 bg-[var(--card)] p-4">
                {view === 'preview' ? (
                  <>
                    {meta.coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={meta.coverUrl}
                        alt="封面"
                        className="mb-4 h-40 w-full rounded border border-white/10 object-cover"
                      />
                    )}
                    <h3 className="text-lg font-bold text-foreground">{meta.title || parsed.title}</h3>
                    {meta.summary && (
                      <p className="mt-2 border-l-2 border-[var(--primary)]/30 pl-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                        {parsed.summary}
                      </p>
                    )}
                    <div className="mt-3 border-t border-white/[0.06] pt-3">
                      <MarkdownPreview content={parsed.content} />
                    </div>
                  </>
                ) : (
                  <div className="-m-4 p-0">
                    {diff.map((line, index) => (
                      <DiffRow key={index} line={line} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 提交信息 */}
          <div>
            <label
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
              htmlFor="commit-message"
            >
              {'//'} 3. Commit message *
            </label>
            <input
              id="commit-message"
              className={inputClass}
              value={commitMessage}
              onChange={(event) => setCommitMessage(event.target.value)}
              placeholder="docs(article): 新增《把 PLC 调试经验讲给外行听》"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="font-mono text-[10px] text-muted-foreground">status:</span>
              {(['published', 'draft'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPublishState(value)}
                  className={`rounded border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    publishState === value
                      ? 'border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)]'
                      : 'border-white/10 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {value === 'published' ? '发布到博客' : '存为草稿'}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-md border border-[var(--danger)]/30 bg-[var(--danger)]/5 px-3 py-2 font-mono text-[11px] text-[var(--danger)]">
              {'✗'} {error}
            </p>
          )}
          {message && (
            <p className="flex items-center gap-1.5 rounded-md border border-[var(--primary)]/30 bg-[var(--primary)]/5 px-3 py-2 font-mono text-[11px] text-[var(--primary)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {message}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
            <button
              type="button"
              onClick={commit}
              disabled={!canCommit}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-4 py-2 font-mono text-xs text-[var(--primary)] transition-all hover:bg-[var(--primary)]/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {committing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <GitCommitHorizontal className="h-3.5 w-3.5" />
              )}
              {committing ? '提交中…' : '提交文章'}
            </button>
            {staged && (
              <button
                type="button"
                onClick={resetStaged}
                className="font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              >
                取消
              </button>
            )}
            {staged && (
              <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                {base ? 'update' : 'new file'} · +{stat.added} −{stat.removed}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 文件列表 */}
      <div className="glass-card rounded-lg">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-5 py-3 font-mono text-[11px] text-muted-foreground">
          <span className="text-[var(--primary)]">ls articles/</span>
          <span className="ml-auto">{items.length} 篇</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center font-mono text-xs text-muted-foreground">
            {'//'} 还没有文章，上传一个 .md 文件开始
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 transition-colors hover:bg-white/[0.02]"
              >
                <span className="font-mono text-[10px] text-muted-foreground/50">-rw-r--r--</span>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                    item.status === 'published'
                      ? 'border-[var(--primary)]/30 bg-[var(--primary)]/5 text-[var(--primary)]'
                      : 'border-[var(--warn)]/30 bg-[var(--warn)]/5 text-[var(--warn)]'
                  }`}
                >
                  {item.status === 'published' ? 'published' : 'draft'}
                </span>
                <span className="min-w-0 flex-1 break-words text-sm text-foreground">
                  {item.title}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {formatDate(item.published_at)}
                </span>
                <div className="flex items-center gap-3 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => startFromArticle(item.id)}
                    className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[var(--accent)]"
                  >
                    {loadingBase === item.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <GitCommitHorizontal className="h-3 w-3" />
                    )}
                    载入对比
                  </button>
                  {item.status === 'published' && (
                    <Link
                      href={`/articles/${item.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[var(--primary)]"
                    >
                      <Eye className="h-3 w-3" />
                      查看
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id, item.title)}
                    className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
