'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ImagePlus,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { adminFetch, UnauthorizedError } from '@/components/admin-gate';
import { uploadAdminFile } from '@/components/upload-client';
import { MAX_WALL_MEDIA, type WallMediaItem } from '@/lib/wall-media';

interface SubjectRecord {
  id: string;
  name: string;
  summary: string | null;
  sort_order: number | null;
  created_at: string;
  noteCount?: number;
  latestNoteAt?: string | null;
}

interface NoteRecord {
  id: string;
  subject_id: string;
  title: string;
  content: string | null;
  media: WallMediaItem[] | null;
  note_date: string;
  created_at: string;
  updated_at: string | null;
}

interface SubjectForm {
  id: string;
  name: string;
  summary: string;
  sortOrder: string;
}

interface NoteForm {
  id: string;
  subjectId: string;
  title: string;
  content: string;
  date: string;
  media: WallMediaItem[];
}

const inputClass =
  'w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-[var(--primary)]/50 focus:outline-none';

const labelClass =
  'mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground';

/** Date -> <input type="date"> 值（本地时区） */
function toDateInputValue(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** <input type="date"> 值 -> ISO 字符串（固定本地中午，避免时区跨天） */
function dateInputToIso(value: string): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

const emptySubjectForm = (): SubjectForm => ({ id: '', name: '', summary: '', sortOrder: '' });

const emptyNoteForm = (subjectId = ''): NoteForm => ({
  id: '',
  subjectId,
  title: '',
  content: '',
  date: toDateInputValue(new Date()),
  media: [],
});

function formatDay(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function NoteManager() {
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [activeSubjectId, setActiveSubjectId] = useState('');
  const [subjectForm, setSubjectForm] = useState<SubjectForm>(emptySubjectForm);
  const [noteForm, setNoteForm] = useState<NoteForm>(emptyNoteForm());

  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [savingSubject, setSavingSubject] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSubjects = useCallback(async (keepActive?: string) => {
    setLoadingSubjects(true);
    try {
      const res = await adminFetch('/api/note-subjects');
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? '加载科目失败');

      const list = (json.data ?? []) as SubjectRecord[];
      setSubjects(list);

      setActiveSubjectId((prev) => {
        const wanted = keepActive ?? prev;
        if (wanted && list.some((s) => s.id === wanted)) return wanted;
        return list[0]?.id ?? '';
      });
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '加载科目失败');
    } finally {
      setLoadingSubjects(false);
    }
  }, []);

  const loadNotes = useCallback(async (subjectId: string) => {
    if (!subjectId) {
      setNotes([]);
      return;
    }
    setLoadingNotes(true);
    try {
      const res = await adminFetch(`/api/note-entries?subject_id=${encodeURIComponent(subjectId)}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? '加载笔记失败');
      setNotes((json.data ?? []) as NoteRecord[]);
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : '加载笔记失败');
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    setNoteForm((prev) => (prev.subjectId === activeSubjectId ? prev : { ...prev, subjectId: activeSubjectId }));
    loadNotes(activeSubjectId);
  }, [activeSubjectId, loadNotes]);

  const resetSubjectForm = () => {
    setSubjectForm(emptySubjectForm());
    setError('');
    setMessage('');
  };

  const startEditSubject = (subject: SubjectRecord) => {
    setError('');
    setMessage('');
    setSubjectForm({
      id: subject.id,
      name: subject.name,
      summary: subject.summary ?? '',
      sortOrder: subject.sort_order === null || subject.sort_order === undefined ? '' : String(subject.sort_order),
    });
  };

  const handleSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSubject) return;
    if (!subjectForm.name.trim()) {
      setError('科目名称不能为空');
      return;
    }

    setSavingSubject(true);
    setError('');
    setMessage('');

    try {
      const sortOrderNum = subjectForm.sortOrder.trim() === '' ? undefined : Number(subjectForm.sortOrder);
      const payload = {
        name: subjectForm.name.trim(),
        summary: subjectForm.summary.trim(),
        sort_order: Number.isFinite(sortOrderNum) ? sortOrderNum : undefined,
      };

      const res = await adminFetch(subjectForm.id ? `/api/note-subjects/${subjectForm.id}` : '/api/note-subjects', {
        method: subjectForm.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? '保存失败');

      setMessage(subjectForm.id ? '科目已更新' : '科目已创建');
      const createdId = !subjectForm.id && json.data?.id ? String(json.data.id) : undefined;
      setSubjectForm(emptySubjectForm());
      await loadSubjects(createdId ?? subjectForm.id ?? undefined);
      if (createdId) setActiveSubjectId(createdId);
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingSubject(false);
    }
  };

  const handleDeleteSubject = async (subject: SubjectRecord) => {
    if (!window.confirm(`确认删除科目「${subject.name}」？该科目下的所有笔记会一并删除，不可恢复。`)) return;
    setError('');
    setMessage('');
    try {
      const res = await adminFetch(`/api/note-subjects/${subject.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? '删除失败');
      setMessage('科目已删除');
      if (subjectForm.id === subject.id) setSubjectForm(emptySubjectForm());
      await loadSubjects();
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : err instanceof Error ? err.message : '删除失败');
    }
  };

  const resetNoteForm = () => {
    setNoteForm(emptyNoteForm(activeSubjectId));
    setError('');
    setMessage('');
  };

  const startEditNote = (note: NoteRecord) => {
    setError('');
    setMessage('');
    setActiveSubjectId(note.subject_id);
    setNoteForm({
      id: note.id,
      subjectId: note.subject_id,
      title: note.title,
      content: note.content ?? '',
      date: toDateInputValue(note.note_date),
      media: note.media ?? [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** 上传图片 / 视频到对象存储（10 年签名） */
  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || uploading) return;

    const room = MAX_WALL_MEDIA - noteForm.media.length;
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
        const { json } = await uploadAdminFile(file, 'notes');
        if (!json.success) throw new Error(json.error ?? '上传失败');
        if (!json.data) throw new Error('上传响应缺少文件信息');

        const contentType: string = json.data.content_type ?? file.type;
        uploaded.push({
          url: json.data.file_url as string,
          type: contentType.startsWith('video/') ? 'video' : 'image',
        });
      }

      setNoteForm((prev) => ({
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
    setNoteForm((prev) => ({ ...prev, media: prev.media.filter((_, i) => i !== index) }));
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingNote) return;
    if (!noteForm.subjectId) {
      setError('请先选择或创建一个科目');
      return;
    }
    if (!noteForm.title.trim()) {
      setError('笔记标题不能为空');
      return;
    }
    if (!noteForm.content.trim() && noteForm.media.length === 0) {
      setError('正文和图片/视频至少填写一项');
      return;
    }

    setSavingNote(true);
    setError('');
    setMessage('');

    try {
      const payload = {
        subject_id: noteForm.subjectId,
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        media: noteForm.media,
        note_date: dateInputToIso(noteForm.date),
      };

      const res = await adminFetch(noteForm.id ? `/api/note-entries/${noteForm.id}` : '/api/note-entries', {
        method: noteForm.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? '保存失败');

      setMessage(noteForm.id ? '笔记已保存并重新发布' : '笔记已发布');
      setNoteForm(emptyNoteForm(noteForm.subjectId));
      await Promise.all([loadNotes(noteForm.subjectId), loadSubjects(noteForm.subjectId)]);
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (note: NoteRecord) => {
    if (!window.confirm(`确认删除笔记「${note.title}」？该操作不可恢复。`)) return;
    setError('');
    setMessage('');
    try {
      const res = await adminFetch(`/api/note-entries/${note.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? '删除失败');
      setMessage('笔记已删除');
      if (noteForm.id === note.id) setNoteForm(emptyNoteForm(activeSubjectId));
      await Promise.all([loadNotes(activeSubjectId), loadSubjects(activeSubjectId)]);
    } catch (err) {
      setError(err instanceof UnauthorizedError ? err.message : err instanceof Error ? err.message : '删除失败');
    }
  };

  const activeSubject = subjects.find((s) => s.id === activeSubjectId) ?? null;

  return (
    <div className="space-y-10">
      {/* STEP 1 · 科目 */}
      <form onSubmit={handleSubjectSubmit} className="glass-card rounded-lg p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-mono text-sm text-foreground">
            <Layers className="h-4 w-4 text-[var(--primary)]" />
            STEP 1 · {subjectForm.id ? '编辑科目' : '新建科目'}
          </h2>
          {subjectForm.id && (
            <button
              type="button"
              onClick={resetSubjectForm}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-[var(--danger)]"
            >
              <X className="h-3.5 w-3.5" />
              取消编辑
            </button>
          )}
        </div>

        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-[2fr_1fr]">
            <div>
              <label className={labelClass} htmlFor="subject-name">
                科目名称 *
              </label>
              <input
                id="subject-name"
                className={inputClass}
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                placeholder="例如：PLC 编程 / 三菱 FX 系列"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="subject-sort">
                排序（可选，小的在前）
              </label>
              <input
                id="subject-sort"
                type="number"
                className={inputClass}
                value={subjectForm.sortOrder}
                onChange={(e) => setSubjectForm({ ...subjectForm, sortOrder: e.target.value })}
                placeholder="留空自动排到后面"
              />
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="subject-summary">
              科目简介（可选）
            </label>
            <textarea
              id="subject-summary"
              rows={2}
              className={`${inputClass} resize-y`}
              value={subjectForm.summary}
              onChange={(e) => setSubjectForm({ ...subjectForm, summary: e.target.value })}
              placeholder="一句话说明这个科目学什么、为什么学"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={savingSubject}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-5 py-2 font-mono text-xs text-[var(--primary)] transition-all hover:bg-[var(--primary)]/20 disabled:opacity-50"
            >
              {savingSubject ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {subjectForm.id ? '保存科目' : '创建科目'}
            </button>
          </div>
        </div>
      </form>

      {/* 科目列表 */}
      <div className="glass-card rounded-lg p-6 md:p-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-mono text-sm text-foreground">
            科目列表 <span className="text-[var(--primary)]">({subjects.length})</span>
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {'//'} 点击切换
          </span>
        </div>

        {loadingSubjects ? (
          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--primary)]" />
            LOADING...
          </div>
        ) : subjects.length === 0 ? (
          <p className="font-mono text-xs text-muted-foreground">还没有科目，先在上面建一个。</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {subjects.map((subject) => {
              const active = subject.id === activeSubjectId;
              return (
                <li key={subject.id}>
                  <div
                    className={`flex items-center gap-3 rounded-md border px-4 py-3 transition-colors ${
                      active
                        ? 'border-[var(--primary)]/40 bg-[var(--primary)]/[0.06]'
                        : 'border-white/[0.06] bg-white/[0.02] hover:border-[var(--primary)]/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSubjectId(subject.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`block truncate text-sm font-medium ${
                          active ? 'text-[var(--primary)]' : 'text-foreground/90'
                        }`}
                      >
                        {subject.name}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                        {subject.noteCount ?? 0} 篇
                        {subject.latestNoteAt ? ` · 最近 ${formatDay(subject.latestNoteAt)}` : ''}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSubject(subject)}
                        className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-[var(--accent)]"
                        aria-label="编辑科目"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(subject)}
                        className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-[var(--danger)]"
                        aria-label="删除科目"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* STEP 2 · 笔记 */}
      <form onSubmit={handleNoteSubmit} className="glass-card rounded-lg p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-mono text-sm text-foreground">
            <BookOpen className="h-4 w-4 text-[var(--primary)]" />
            STEP 2 · {noteForm.id ? '修改笔记并重新发布' : '上传今日笔记'}
          </h2>
          {noteForm.id && (
            <button
              type="button"
              onClick={resetNoteForm}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-[var(--danger)]"
            >
              <X className="h-3.5 w-3.5" />
              取消编辑
            </button>
          )}
        </div>

        {subjects.length === 0 ? (
          <p className="font-mono text-xs text-muted-foreground">先创建科目，才能上传笔记。</p>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="note-subject">
                  所属科目 *
                </label>
                <select
                  id="note-subject"
                  className={inputClass}
                  value={noteForm.subjectId}
                  onChange={(e) => setNoteForm({ ...noteForm, subjectId: e.target.value })}
                >
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id} className="bg-[var(--card)]">
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="note-date">
                  学习日期
                </label>
                <input
                  id="note-date"
                  type="date"
                  className={inputClass}
                  value={noteForm.date}
                  onChange={(e) => setNoteForm({ ...noteForm, date: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className={labelClass} htmlFor="note-title">
                笔记标题 *
              </label>
              <input
                id="note-title"
                className={inputClass}
                value={noteForm.title}
                onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                placeholder="例如：定位指令 ZRN 与回原点流程"
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="note-content">
                今日学到的内容
              </label>
              <textarea
                id="note-content"
                rows={8}
                className={`${inputClass} resize-y font-mono text-[13px] leading-relaxed`}
                value={noteForm.content}
                onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                placeholder={'支持换行。可以写命令、报错现象、排查过程、心得结论。'}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className={`${labelClass} mb-0`}>图片 / 视频（可选，最多 {MAX_WALL_MEDIA} 个）</span>
                <span className="font-mono text-[10px] text-muted-foreground/60">
                  {noteForm.media.length}/{MAX_WALL_MEDIA}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {noteForm.media.map((item, index) => (
                  <div
                    key={`${item.url}-${index}`}
                    className="group relative h-20 w-20 overflow-hidden rounded-md border border-white/10 bg-black/40"
                  >
                    {item.type === 'video' ? (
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

                {noteForm.media.length < MAX_WALL_MEDIA && (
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
                disabled={savingNote}
                className="inline-flex items-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-5 py-2 font-mono text-xs text-[var(--primary)] transition-all hover:bg-[var(--primary)]/20 disabled:opacity-50"
              >
                {savingNote ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {noteForm.id ? '保存并重新发布' : '发布笔记'}
              </button>
              {noteForm.id && (
                <button
                  type="button"
                  onClick={resetNoteForm}
                  className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  重置
                </button>
              )}
            </div>
          </div>
        )}
      </form>

      {/* 笔记列表 */}
      <div className="glass-card rounded-lg p-6 md:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-mono text-sm text-foreground">
            <CalendarDays className="h-4 w-4 text-[var(--primary)]" />
            {activeSubject ? `${activeSubject.name} · 笔记` : '笔记'}
            <span className="text-[var(--primary)]">({notes.length})</span>
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {'//'} latest first
          </span>
        </div>

        {loadingNotes ? (
          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--primary)]" />
            LOADING...
          </div>
        ) : notes.length === 0 ? (
          <p className="font-mono text-xs text-muted-foreground">
            {activeSubject ? '这个科目还没有笔记。' : '先选择一个科目。'}
          </p>
        ) : (
          <ul className="space-y-3">
            {notes.map((note) => (
              <li
                key={note.id}
                className="rounded-md border border-white/[0.06] bg-white/[0.02] p-4 transition-colors hover:border-[var(--primary)]/25"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted-foreground">
                      <span className="text-[var(--primary)]/80">{formatDay(note.note_date)}</span>
                      {note.media && note.media.length > 0 && (
                        <span className="text-[var(--accent)]/70">{note.media.length} 个附件</span>
                      )}
                      {note.updated_at && note.updated_at !== note.created_at && (
                        <span className="text-muted-foreground/60">已改过</span>
                      )}
                    </div>
                    <p className="truncate text-sm font-medium text-foreground/90">{note.title}</p>
                    {note.content && (
                      <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                        {note.content}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEditNote(note)}
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-[var(--accent)]"
                      aria-label="编辑笔记"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note)}
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-[var(--danger)]"
                      aria-label="删除笔记"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {note.media && note.media.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {note.media.slice(0, 6).map((m, i) =>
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
                    {note.media.length > 6 && (
                      <span className="flex h-10 items-center rounded border border-white/10 px-2 font-mono text-[10px] text-muted-foreground">
                        +{note.media.length - 6}
                      </span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
