'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowLeft, Terminal, ShieldCheck, Mail, Check } from 'lucide-react';

/** 站主联系邮箱（申请邀请码用） */
const OWNER_EMAIL = 'fuzihao888@qq.com';

/** 把当日 token 拼到目标地址上（iframe 里 Cookie 可能被拒，用 URL 兜底） */
function withAccessToken(target: string, token?: string): string {
  if (!token) return target;
  const [beforeHash, hash] = target.split('#');
  const sep = beforeHash.includes('?') ? '&' : '?';
  const url = `${beforeHash}${sep}access=${encodeURIComponent(token)}`;
  return hash ? `${url}#${hash}` : url;
}

/** 本日内 token 的缓存键（Cookie 被拒时用于自动二次进入） */
const TOKEN_KEY = 'wd_token';

/** 北京时间日期键，与服务端保持一致 */
function beijingDateKeyClient(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default function DiaryUnlockPage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [next, setNext] = useState('/work-diary');
  const [tip, setTip] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  /** 点击「获取邀请码」：复制站主邮箱并给出申请提示 */
  async function handleRequestCode() {
    let message = '已复制站主邮箱，请发送邮件说明来意，申请简历邀请码';
    try {
      await navigator.clipboard.writeText(OWNER_EMAIL);
    } catch {
      try {
        window.prompt('请手动复制站主邮箱', OWNER_EMAIL);
      } catch {
        // 忽略：用户取消
      }
      message = `复制失败，请手动记录邮箱：${OWNER_EMAIL}`;
    }
    setCopied(!message.startsWith('复制失败'));
    setTip(message);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get('next');
    const dest = target && target.startsWith('/work-diary') ? target : '/work-diary';
    setNext(dest);

    // 当日内已解锁过：直接带 token 跳回去（覆盖 iframe 中 Cookie 被浏览器拒收的情况）
    try {
      const saved = window.sessionStorage.getItem(TOKEN_KEY);
      if (saved && saved.startsWith(`${beijingDateKeyClient()}.`)) {
        window.location.replace(withAccessToken(dest, saved));
        return;
      }
    } catch {
      // 隐私模式下 sessionStorage 不可用，忽略
    }

    inputRef.current?.focus();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const value = code.trim().toUpperCase();
    if (!value) {
      setError('请输入邀请码');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/work-diary/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: value }),
      });
      const json: {
        success?: boolean;
        message?: string;
        data?: { token?: string };
      } = await res.json();
      if (res.ok && json.success) {
        try {
          window.sessionStorage.setItem(TOKEN_KEY, json.data?.token ?? '');
        } catch {
          // 忽略存储失败
        }
        window.location.replace(withAccessToken(next, json.data?.token));
        return;
      }
      setError(json.message || '邀请码不正确或已过期');
    } catch {
      setError('网络异常，请稍后重试');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center pt-24 pb-20">
      <div className="section-container max-w-xl">
        <div className="glass-card neon-border p-8 md:p-10">
          <div className="flex items-center gap-3 mb-2">
            <Lock size={16} className="text-[var(--primary)]" />
            <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[var(--primary)]/60">
              &gt; access_control
            </span>
          </div>
          <h1 className="text-2xl font-bold mb-2">
            <span className="text-gradient">工作日记</span> 需要邀请码
          </h1>
          <p className="text-sm text-muted-foreground font-mono mb-8 leading-relaxed">
            {'//'} 该页面仅对受邀访客开放，邀请码每日更新，请向 Banana 索取当日邀请码。
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="invite-code"
                className="block text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground mb-2"
              >
                invite_code
              </label>
              <input
                id="invite-code"
                ref={inputRef}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="XXXXXX"
                autoComplete="off"
                spellCheck={false}
                maxLength={12}
                className="w-full bg-white/[0.03] border border-white/10 rounded-md px-4 py-3 font-mono text-center text-lg tracking-[0.4em] text-[var(--primary)] placeholder:text-white/15 focus:outline-none focus:border-[var(--primary)]/40 focus:shadow-[0_0_24px_rgba(var(--primary-rgb),0.12)] transition-all"
              />
            </div>

            {error && (
              <p className="text-xs font-mono text-[var(--danger)] flex items-center gap-2">
                <Terminal size={12} /> {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md border border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--primary)] font-mono text-sm hover:bg-[var(--primary)]/20 hover:shadow-[0_0_20px_rgba(var(--primary-rgb),0.15)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShieldCheck size={16} />
              {loading ? 'VERIFYING...' : '验证并进入'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/[0.06] flex items-center justify-between gap-3">
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-[var(--primary)] transition-colors"
            >
              <ArrowLeft size={12} /> 返回关于我
            </Link>
            <button
              type="button"
              onClick={handleRequestCode}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--primary)]/25 bg-[var(--primary)]/[0.06] px-2.5 py-1.5 text-[11px] font-mono text-[var(--primary)]/90 hover:border-[var(--primary)]/50 hover:bg-[var(--primary)]/15 hover:shadow-[0_0_14px_rgba(var(--primary-rgb),0.18)] transition-all"
            >
              {copied ? <Check size={12} /> : <Mail size={12} />}
              {copied ? '已复制' : '获取邀请码'}
            </button>
          </div>

          {tip && (
            <p className="mt-3 text-[11px] font-mono leading-relaxed text-[var(--primary)]/70">
              {'// '}
              {tip}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
