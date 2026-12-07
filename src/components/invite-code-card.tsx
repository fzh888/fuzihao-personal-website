'use client';

import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Copy, Check, ArrowRight, RefreshCw } from 'lucide-react';
import { adminFetch, UnauthorizedError, clearPass } from '@/components/admin-gate';

interface InviteInfo {
  today: string;
  tomorrow: string;
  resetsIn: number;
}

/** 站长专用卡片：展示工作日记今日 / 明日邀请码，并可一键解锁进入 */
export function InviteCodeCard() {
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminFetch('/api/work-diary/invite');
      const json = await res.json();
      if (json.success) {
        setInfo(json.data);
        setError('');
      } else {
        setError(json.message || '获取邀请码失败');
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        clearPass();
        setError('管理口令已失效，请刷新页面重新解锁');
      } else {
        setError('网络异常，请稍后重试');
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCopy = async () => {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(info.today);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('复制失败，请手动复制');
    }
  };

  const handleEnter = async () => {
    if (!info || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/work-diary/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: info.today }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        window.open('/work-diary', '_blank');
      } else {
        setError(json.message || '解锁失败');
      }
    } catch {
      setError('网络异常，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const hoursLeft = info ? Math.floor(info.resetsIn / 3600) : 0;

  return (
    <div className="glass-card neon-border p-6 mb-8">
      <div className="flex items-center justify-between gap-4 mb-5">
        <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em] flex items-center gap-2">
          <KeyRound size={12} /> &gt; DIARY_INVITE_CODE
        </h3>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground hover:text-[var(--primary)] transition-colors"
        >
          <RefreshCw size={11} /> 刷新
        </button>
      </div>

      {error && <p className="text-xs font-mono text-[var(--danger)] mb-3">{'//'} {error}</p>}

      {!info ? (
        <p className="text-sm font-mono text-muted-foreground animate-pulse">
          {'// loading...'}
        </p>
      ) : (
        <div className="grid md:grid-cols-2 gap-5 items-center">
          <div>
            <div className="text-[10px] font-mono text-muted-foreground mb-1.5">
              今日邀请码（{hoursLeft} 小时后更新）
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-2xl tracking-[0.3em] text-[var(--primary)]">
                {info.today}
              </span>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--primary)]/25 bg-[var(--primary)]/[0.06] text-[10px] font-mono text-[var(--primary)] hover:bg-[var(--primary)]/15 transition-all"
              >
                {copied ? <Check size={11} /> : <Copy size={11} />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <div className="text-[10px] font-mono text-white/25 mt-2">
              明日自动更新为：{info.tomorrow}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-mono leading-relaxed">
              {'//'} 把这个码发给需要查看简历的人，工作日记每日 00:00 自动更换邀请码。
            </p>
            <button
              onClick={handleEnter}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--primary)] font-mono text-xs hover:bg-[var(--primary)]/20 transition-all disabled:opacity-50"
            >
              解锁并进入工作日记 <ArrowRight size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
