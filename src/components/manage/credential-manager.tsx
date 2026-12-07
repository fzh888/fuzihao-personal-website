'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Pencil, Plus, Save, Trash2, Trophy, Upload, X } from 'lucide-react';
import { IterationSection } from '@/components/iteration-section';
import { adminFetch, clearPass, UnauthorizedError } from '@/components/admin-gate';
import { uploadAdminFile } from '@/components/upload-client';

interface Credential {
  id: string;
  type: string;
  title: string;
  description: string | null;
  file_url: string | null;
  file_name: string | null;
  credential_date: string | null;
  created_at: string;
}

interface CredentialForm {
  type: 'award' | 'certificate';
  title: string;
  description: string;
  credential_date: string;
}

const emptyForm: CredentialForm = {
  type: 'award',
  title: '',
  description: '',
  credential_date: '',
};

export function CredentialManager() {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [form, setForm] = useState<CredentialForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ url: string; name: string } | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const fetchCredentials = useCallback(async () => {
    try {
      const res = await adminFetch('/api/credentials');
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error ?? '读取奖项证书失败');
      }
      setCredentials(json.data);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '读取奖项证书失败',
      });
      console.error('Failed to fetch credentials:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCredentials();
  }, [fetchCredentials]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const { response, json } = await uploadAdminFile(file, 'credentials');
      if (!response.ok || !json.success || !json.data) {
        throw new Error(json.error ?? '附件上传失败');
      }
      setUploadedFile({ url: json.data.file_url, name: json.data.file_name ?? file.name });
      setMessage({ type: 'success', text: '附件上传成功' });
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '附件上传失败',
      });
      console.error('Upload failed:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        ...form,
        file_url: uploadedFile?.url || null,
        file_name: uploadedFile?.name || null,
      };

      const res = editingId
        ? await adminFetch(`/api/credentials/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        : await adminFetch('/api/credentials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error ?? '保存失败');
      }

      setForm(emptyForm);
      setEditingId(null);
      setUploadedFile(null);
      setMessage({ type: 'success', text: editingId ? '奖项证书已更新' : '奖项证书已创建' });
      await fetchCredentials();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      setMessage({ type: 'error', text: err instanceof Error ? err.message : '保存失败' });
      console.error('Save failed:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (c: Credential) => {
    setEditingId(c.id);
    setForm({
      type: c.type as 'award' | 'certificate',
      title: c.title,
      description: c.description || '',
      credential_date: c.credential_date || '',
    });
    setUploadedFile(c.file_url ? { url: c.file_url, name: c.file_name || '' } : null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除？')) return;
    try {
      const res = await adminFetch(`/api/credentials/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error ?? '删除失败');
      setMessage({ type: 'success', text: '奖项证书已删除' });
      await fetchCredentials();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        window.location.reload();
        return;
      }
      setMessage({ type: 'error', text: err instanceof Error ? err.message : '删除失败' });
      console.error('Delete failed:', err);
    }
  };

  const handleCancel = () => {
    setForm(emptyForm);
    setEditingId(null);
    setUploadedFile(null);
  };

  const awards = credentials.filter((c) => c.type === 'award');
  const certs = credentials.filter((c) => c.type === 'certificate');

  const formRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  // 跳转添加：重置为新增模式并滚动聚焦到表单
  const jumpToAdd = (type: 'award' | 'certificate') => {
    setEditingId(null);
    setForm({ ...emptyForm, type });
    setUploadedFile(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => titleRef.current?.focus(), 450);
  };

  return (
    <IterationSection version="v1.0" label="MANAGE_CREDENTIALS">
      <div className="grid md:grid-cols-2 gap-8">
        {/* Form */}
        <div ref={formRef} className="glass-card neon-border p-6 space-y-4 scroll-mt-28">
          <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em]">
            {editingId ? '> EDIT_ENTRY' : '> NEW_ENTRY'}
          </h3>

          {message && (
            <p
              role={message.type === 'error' ? 'alert' : 'status'}
              className={`text-xs font-mono ${
                message.type === 'success' ? 'text-[var(--primary)]' : 'text-[var(--danger)]'
              }`}
            >
              {message.type === 'success' ? '✓' : '✗'} {message.text}
            </p>
          )}

          {/* Type */}
          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1 block">
              {'// TYPE'}
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setForm({ ...form, type: 'award' })}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono border transition-all ${
                  form.type === 'award'
                    ? 'bg-[var(--warn)]/10 border-[var(--warn)]/40 text-[var(--warn)]'
                    : 'bg-white/[0.02] border-white/[0.06] text-muted-foreground hover:border-white/20'
                }`}
              >
                <Trophy size={12} /> 奖项
              </button>
              <button
                onClick={() => setForm({ ...form, type: 'certificate' })}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono border transition-all ${
                  form.type === 'certificate'
                    ? 'bg-[var(--accent)]/10 border-[var(--accent)]/40 text-[var(--accent)]'
                    : 'bg-white/[0.02] border-white/[0.06] text-muted-foreground hover:border-white/20'
                }`}
              >
                <FileText size={12} /> 证书
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1 block">
              {'// TITLE'}
            </label>
            <input
              ref={titleRef}
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="例：驾驶证"
              className="w-full bg-black/40 border border-white/[0.06] rounded-md px-3 py-2 text-sm font-mono text-white placeholder:text-white/20 focus:border-[var(--primary)]/40 focus:outline-none transition-colors"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1 block">
              {'// DESCRIPTION'}
            </label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="补充说明（可选）"
              rows={2}
              className="w-full bg-black/40 border border-white/[0.06] rounded-md px-3 py-2 text-sm font-mono text-white placeholder:text-white/20 focus:border-[var(--primary)]/40 focus:outline-none transition-colors resize-none"
            />
          </div>

          {/* Date */}
          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1 block">
              {'// DATE'}
            </label>
            <input
              type="date"
              value={form.credential_date}
              onChange={(e) => setForm({ ...form, credential_date: e.target.value })}
              className="w-full bg-black/40 border border-white/[0.06] rounded-md px-3 py-2 text-sm font-mono text-white placeholder:text-white/20 focus:border-[var(--primary)]/40 focus:outline-none transition-colors"
            />
          </div>

          {/* File Upload */}
          <div>
            <label className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1 block">
              {'// ATTACHMENT'}
            </label>
            <label className="flex items-center gap-2 px-3 py-2 bg-black/40 border border-white/[0.06] rounded-md cursor-pointer hover:border-white/20 transition-colors">
              <Upload size={14} className="text-[var(--primary)]" />
              <span className="text-xs font-mono text-muted-foreground truncate">
                {uploading ? 'uploading...' : uploadedFile ? uploadedFile.name : '点击上传附件（可选）'}
              </span>
              <input type="file" className="hidden" onChange={handleFileUpload} />
            </label>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleSubmit}
              disabled={saving || !form.title.trim()}
              className="flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--primary)]/10 border border-[var(--primary)]/30 text-[var(--primary)] font-mono text-xs hover:bg-[var(--primary)]/20 transition-all disabled:opacity-40"
            >
              <Save size={14} /> {saving ? 'saving...' : editingId ? 'update' : 'create'}
            </button>
            {editingId && (
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 px-4 py-2 rounded-md bg-white/[0.03] border border-white/[0.06] text-muted-foreground font-mono text-xs hover:border-white/20 transition-all"
              >
                <X size={14} /> cancel
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="space-y-6">
          {/* Awards */}
          <div className="glass-card neon-border p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-mono text-[var(--warn)]/60 uppercase tracking-[0.2em]">
                &gt; AWARDS ({awards.length})
              </h3>
              <button
                onClick={() => jumpToAdd('award')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--warn)]/30 bg-[var(--warn)]/5 text-[10px] font-mono text-[var(--warn)] hover:bg-[var(--warn)]/15 hover:border-[var(--warn)]/50 transition-all"
              >
                <Plus size={12} /> 新增奖项
              </button>
            </div>
            {loading ? (
              <p className="text-xs font-mono text-muted-foreground animate-pulse">{'// loading...'}</p>
            ) : awards.length === 0 ? (
              <p className="text-xs font-mono text-white/30">{'// 暂无奖项'}</p>
            ) : (
              <div className="space-y-2">
                {awards.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 bg-white/[0.02] rounded-md border border-white/[0.04] group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-mono truncate">{c.title}</p>
                      {c.description && (
                        <p className="text-[10px] font-mono text-white/30 truncate">{c.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEdit(c)}
                        className="p-1.5 rounded hover:bg-white/[0.06] transition-colors"
                      >
                        <Pencil size={12} className="text-[var(--accent)]" />
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="p-1.5 rounded hover:bg-white/[0.06] transition-colors"
                      >
                        <Trash2 size={12} className="text-[var(--danger)]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certificates */}
          <div className="glass-card neon-border p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-mono text-[var(--accent)]/60 uppercase tracking-[0.2em]">
                &gt; CERTIFICATES ({certs.length})
              </h3>
              <button
                onClick={() => jumpToAdd('certificate')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--accent)]/30 bg-[var(--accent)]/5 text-[10px] font-mono text-[var(--accent)] hover:bg-[var(--accent)]/15 hover:border-[var(--accent)]/50 transition-all"
              >
                <Plus size={12} /> 新增证书
              </button>
            </div>
            {loading ? (
              <p className="text-xs font-mono text-muted-foreground animate-pulse">{'// loading...'}</p>
            ) : certs.length === 0 ? (
              <p className="text-xs font-mono text-white/30">{'// 暂无证书'}</p>
            ) : (
              <div className="space-y-2">
                {certs.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 bg-white/[0.02] rounded-md border border-white/[0.04] group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-mono truncate">{c.title}</p>
                      {c.description && (
                        <p className="text-[10px] font-mono text-white/30 truncate">{c.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleEdit(c)}
                        className="p-1.5 rounded hover:bg-white/[0.06] transition-colors"
                      >
                        <Pencil size={12} className="text-[var(--accent)]" />
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="p-1.5 rounded hover:bg-white/[0.06] transition-colors"
                      >
                        <Trash2 size={12} className="text-[var(--danger)]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </IterationSection>
  );
}
