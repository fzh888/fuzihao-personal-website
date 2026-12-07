'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { IterationSection } from '@/components/iteration-section';
import { adminFetch, clearPass, UnauthorizedError } from '@/components/admin-gate';
import { uploadAdminFile } from '@/components/upload-client';

interface TimelineEntry {
  id: string;
  category: 'learning' | 'portfolio';
  title: string;
  content_type: 'text' | 'image' | 'video' | 'document' | 'link';
  content: string | null;
  description: string | null;
  file_url: string | null;
  file_name: string | null;
  link_url: string | null;
  entry_date: string;
}

type TimelineForm = {
  category: 'learning' | 'portfolio';
  title: string;
  content_type: 'text' | 'image' | 'video' | 'document' | 'link';
  content: string;
  description: string;
  link_url: string;
  entry_date: string;
  file_url: string;
  file_name: string;
};

const emptyForm: TimelineForm = {
  category: 'portfolio',
  title: '',
  content_type: 'text',
  content: '',
  description: '',
  link_url: '',
  entry_date: new Date().toISOString().split('T')[0],
  file_url: '',
  file_name: '',
};

const contentTypeOptions = [
  { value: 'text', label: '文本', icon: BookOpen },
  { value: 'image', label: '图片', icon: ImageIcon },
  { value: 'video', label: '视频', icon: Video },
  { value: 'document', label: '文档', icon: FileText },
  { value: 'link', label: '网站链接', icon: ExternalLink },
];

export function TimelineManager() {
  const [entries, setEntries] = useState<TimelineEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<TimelineForm>(emptyForm);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const fetchEntries = useCallback(async () => {
    const res = await fetch('/api/timeline');
    const data = await res.json();
    if (data.success) setEntries(data.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const { json: data } = await uploadAdminFile(file, 'timeline');
      if (data.success) {
        const uploaded = data.data;
        if (!uploaded) throw new Error('上传响应缺少文件信息');
        setForm((prev) => ({ ...prev, file_url: uploaded.file_url, file_name: uploaded.file_name }));
        showMsg('success', '文件上传成功');
      } else {
        showMsg('error', data.error || '上传失败');
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      showMsg('error', err instanceof Error ? err.message : '上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showMsg('error', '请填写标题');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category: form.category,
        title: form.title,
        content_type: form.content_type,
        content: form.content || null,
        description: form.description || null,
        file_url: form.file_url || null,
        file_name: form.file_name || null,
        link_url: form.link_url || null,
        entry_date: form.entry_date,
      };

      const url = editingId ? `/api/timeline/${editingId}` : '/api/timeline';
      const method = editingId ? 'PUT' : 'POST';
      const res = await adminFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        showMsg('success', editingId ? '更新成功' : '创建成功');
        setForm(emptyForm);
        setEditingId(null);
        fetchEntries();
      } else {
        showMsg('error', data.error || '操作失败');
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      showMsg('error', '操作失败');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (entry: TimelineEntry) => {
    setEditingId(entry.id);
    setForm({
      category: entry.category,
      title: entry.title,
      content_type: entry.content_type,
      content: entry.content || '',
      description: entry.description || '',
      link_url: entry.link_url || '',
      entry_date: entry.entry_date.split('T')[0],
      file_url: entry.file_url || '',
      file_name: entry.file_name || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除此条目？')) return;
    try {
      const res = await adminFetch(`/api/timeline/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showMsg('success', '删除成功');
        fetchEntries();
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      showMsg('error', '删除失败');
    }
  };

  const needsFile =
    form.content_type === 'image' || form.content_type === 'video' || form.content_type === 'document';

  return (
    <div>
      {/* Message toast */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-24 right-4 z-50 px-4 py-3 rounded border text-sm font-mono flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-[var(--primary)]/10 border-[var(--primary)]/30 text-[var(--primary)]'
                : 'bg-[var(--danger)]/10 border-[var(--danger)]/30 text-[var(--danger)]'
            }`}
          >
            {message.type === 'success' ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
            {message.text}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Form */}
        <div className="lg:col-span-2">
          <IterationSection version="v∞.1" label="FORM // READY">
            <form onSubmit={handleSubmit} className="glass-card p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#e2e8f0] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[var(--primary)]" />
                {editingId ? '编辑条目' : '新建条目'}
              </h2>

              {/* Content Type */}
              <div>
                <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// CONTENT_TYPE'}</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {contentTypeOptions.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            content_type: opt.value as TimelineForm['content_type'],
                            file_url: '',
                            file_name: '',
                          }))
                        }
                        className={`py-2 text-[10px] font-mono rounded border transition-all flex flex-col items-center gap-1 ${
                          form.content_type === opt.value
                            ? 'bg-[var(--primary)]/10 border-[var(--primary)]/50 text-[var(--primary)]'
                            : 'bg-white/5 border-white/10 text-[#94a3b8]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// TITLE'}</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="输入标题"
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-sm text-[#e2e8f0] placeholder:text-[#94a3b8]/50 focus:border-[var(--primary)]/50 focus:outline-none transition-colors"
                />
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// ENTRY_DATE'}</label>
                <input
                  type="date"
                  value={form.entry_date}
                  onChange={(e) => setForm((p) => ({ ...p, entry_date: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-sm text-[#e2e8f0] focus:border-[var(--primary)]/50 focus:outline-none transition-colors"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// DESCRIPTION'}</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="简短描述"
                  rows={2}
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-sm text-[#e2e8f0] placeholder:text-[#94a3b8]/50 focus:border-[var(--primary)]/50 focus:outline-none transition-colors resize-none"
                />
              </div>

              {/* Content based on type */}
              {form.content_type === 'text' && (
                <div>
                  <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// CONTENT'}</label>
                  <textarea
                    value={form.content}
                    onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                    placeholder="输入文本内容"
                    rows={5}
                    className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-sm text-[#e2e8f0] placeholder:text-[#94a3b8]/50 focus:border-[var(--primary)]/50 focus:outline-none transition-colors resize-none"
                  />
                </div>
              )}

              {form.content_type === 'link' && (
                <>
                  <div>
                    <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// LINK_URL'}</label>
                    <input
                      type="url"
                      value={form.link_url}
                      onChange={(e) => setForm((p) => ({ ...p, link_url: e.target.value }))}
                      placeholder="https://..."
                      className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-sm text-[#e2e8f0] placeholder:text-[#94a3b8]/50 focus:border-[var(--primary)]/50 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-[#94a3b8] mb-2">
                      {'// COVER_IMAGE'}
                      <span className="ml-2 text-[10px] text-[#94a3b8]/50">网站主界面截图（可选）</span>
                    </label>

                    {form.file_url ? (
                      <div className="relative rounded border border-white/10 bg-white/5 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={form.file_url}
                          alt="网站主界面截图"
                          className="mx-auto max-h-40 w-auto max-w-full rounded object-contain"
                        />
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="truncate text-[10px] text-[#94a3b8]/60">{form.file_name}</span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <label className="cursor-pointer rounded border border-white/10 px-2 py-1 text-[10px] font-mono text-[#94a3b8] transition-colors hover:border-[var(--primary)]/40 hover:text-[var(--primary)]">
                              重新上传
                              <input
                                type="file"
                                className="hidden"
                                accept="image/*"
                                onChange={handleFileUpload}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setForm((p) => ({ ...p, file_url: '', file_name: '' }))}
                              className="rounded border border-white/10 px-2 py-1 text-[10px] font-mono text-[#94a3b8] transition-colors hover:border-[var(--danger)]/40 hover:text-[var(--danger)]"
                            >
                              移除
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <label className="flex h-28 w-full cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-white/10 transition-colors hover:border-[var(--primary)]/30">
                        {uploading ? (
                          <Loader2 className="h-5 w-5 animate-spin text-[var(--primary)]" />
                        ) : (
                          <>
                            <ImageIcon className="mb-1 h-5 w-5 text-[#94a3b8]" aria-hidden="true" />
                            <span className="text-xs text-[#94a3b8]">点击上传网站主界面截图</span>
                            <span className="mt-1 text-[10px] text-[#94a3b8]/50">建议 16:9，栏目会以该图作为封面</span>
                          </>
                        )}
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleFileUpload}
                        />
                      </label>
                    )}
                  </div>
                </>
              )}

              {needsFile && (
                <div>
                  <label className="block text-xs font-mono text-[#94a3b8] mb-2">{'// FILE_UPLOAD'}</label>
                  <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-white/10 rounded cursor-pointer hover:border-[var(--primary)]/30 transition-colors">
                    {uploading ? (
                      <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin" />
                    ) : form.file_url ? (
                      <div className="text-center">
                        <Check className="w-5 h-5 text-[var(--primary)] mx-auto mb-1" />
                        <span className="text-xs text-[#94a3b8]">{form.file_name}</span>
                      </div>
                    ) : (
                      <div className="text-center">
                        <Upload className="w-5 h-5 text-[#94a3b8] mx-auto mb-1" />
                        <span className="text-xs text-[#94a3b8]">点击上传文件</span>
                      </div>
                    )}
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleFileUpload}
                      accept={
                        form.content_type === 'image'
                          ? 'image/*'
                          : form.content_type === 'video'
                            ? 'video/*'
                            : '*/*'
                      }
                    />
                  </label>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 text-sm font-mono uppercase tracking-wider rounded border border-[var(--primary)]/50 text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {editingId ? 'UPDATE' : 'CREATE'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setForm(emptyForm);
                    setEditingId(null);
                  }}
                  className="w-full py-2 text-xs font-mono text-[#94a3b8] hover:text-[#e2e8f0] transition-colors"
                >
                  取消编辑
                </button>
              )}
            </form>
          </IterationSection>
        </div>

        {/* Entry list */}
        <div className="lg:col-span-3">
          <IterationSection version="v∞.2" label="LIST // READY">
            <div className="glass-card p-6">
              <h2 className="text-lg font-bold text-[#e2e8f0] mb-4">已有条目 ({entries.length})</h2>

              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin" />
                </div>
              ) : entries.length === 0 ? (
                <p className="text-[#94a3b8] text-center py-12">暂无条目，在左侧创建第一条吧</p>
              ) : (
                <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-2">
                  {entries.map((entry) => (
                    <motion.div
                      key={entry.id}
                      layout
                      className="p-4 rounded border border-white/10 bg-white/[0.02] hover:border-white/20 transition-all group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border ${
                                entry.category === 'learning'
                                  ? 'text-[var(--accent)] border-[var(--accent)]/30'
                                  : 'text-[var(--warn)] border-[var(--warn)]/30'
                              }`}
                            >
                              {entry.category === 'learning' ? 'LEARN' : 'WORK'}
                            </span>
                            <span className="text-[10px] font-mono text-[#94a3b8]">
                              {entry.content_type.toUpperCase()}
                            </span>
                            <span className="text-[10px] font-mono text-[#94a3b8]/50">
                              {new Date(entry.entry_date).toLocaleDateString('zh-CN')}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-[#e2e8f0] truncate">{entry.title}</h3>
                          {entry.description && (
                            <p className="text-xs text-[#94a3b8] mt-1 line-clamp-2">{entry.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleEdit(entry)}
                            className="p-1.5 text-[#94a3b8] hover:text-[var(--accent)] transition-colors"
                            title="编辑"
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(entry.id)}
                            className="p-1.5 text-[#94a3b8] hover:text-[var(--danger)] transition-colors"
                            title="删除"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </IterationSection>
        </div>
      </div>
    </div>
  );
}
