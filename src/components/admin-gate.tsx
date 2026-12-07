'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

export const ADMIN_PASS_HEADER = 'x-admin-pass';
export const SESSION_KEY = 'banana_admin_pass';

/** 从 sessionStorage 取口令（iframe / 隐私模式下 storage 可能不可用，统一兜底为空） */
export function getStoredPass(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(SESSION_KEY) ?? '';
  } catch {
    return '';
  }
}

/** 保存口令到 sessionStorage（仅当前标签页会话有效） */
export function storePass(pass: string): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, pass);
  } catch {
    // storage 不可用时退化为仅内存态，当前会话刷新后需重新输入
  }
}

export function clearPass(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // 忽略不可用场景
  }
}

/** 管理端 fetch：自动附带管理口令头；401 时抛出 UnauthorizedError */
export class UnauthorizedError extends Error {
  constructor() {
    super('管理口令无效或已过期，请重新解锁');
  }
}

export async function adminFetch(input: string, init?: RequestInit): Promise<Response> {
  const pass = getStoredPass();
  const headers = new Headers(init?.headers);
  headers.set(ADMIN_PASS_HEADER, pass);
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) throw new UnauthorizedError();
  return res;
}

interface AdminGateProps {
  /** 解锁成功后渲染的管理界面 */
  children: React.ReactNode;
}

/**
 * 管理页门禁：输入口令解锁后才能看到管理界面。
 * 口令校验由 POST /api/admin/verify 完成，前端不缓存任何绕过逻辑。
 */
export function AdminGate({ children }: AdminGateProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const verify = useCallback(async (candidate: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { [ADMIN_PASS_HEADER]: candidate },
      });
      if (!res.ok) return false;

      // 同一个管理口令同时建立站主聊天会话；失败不影响后台解锁。
      await fetch('/api/chat/owner-session', {
        method: 'POST',
        headers: { [ADMIN_PASS_HEADER]: candidate },
      }).catch(() => undefined);
      return true;
    } catch {
      return false;
    }
  }, []);

  // 已存口令时静默复验，避免刷新后重复输入
  useEffect(() => {
    const stored = getStoredPass();
    if (!stored) {
      setChecking(false);
      return;
    }
    verify(stored).then((ok) => {
      if (ok) setUnlocked(true);
      else clearPass();
      setChecking(false);
    });
  }, [verify]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pass.trim() || busy) return;
    setBusy(true);
    setError('');
    const ok = await verify(pass.trim());
    if (ok) {
      storePass(pass.trim());
      setUnlocked(true);
    } else {
      setError('口令不正确，请重试');
      setPass('');
    }
    setBusy(false);
  };

  if (checking) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="font-mono text-sm text-muted-foreground animate-pulse">VERIFYING ACCESS...</div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="glass-card w-full max-w-sm rounded-lg border p-8">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/10">
              <Lock className="h-6 w-6 text-[var(--primary)]" />
            </div>
            <div>
              <h2 className="font-mono text-lg text-foreground">ACCESS RESTRICTED</h2>
              <p className="mt-1 text-sm text-muted-foreground">此区域仅限站主操作，请输入管理口令</p>
            </div>
          </div>
          <form onSubmit={handleUnlock} className="space-y-4">
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="ADMIN PASSPHRASE"
              autoFocus
              className="w-full rounded-md border border-white/10 bg-[var(--background-deep)] px-3 py-2.5 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-[var(--primary)]/60"
            />
            {error && (
              <p className="font-mono text-xs text-[var(--danger)]">{'// '}{error}</p>
            )}
            <button
              type="submit"
              disabled={busy || !pass.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-4 py-2.5 font-mono text-sm text-[var(--primary)] transition-all hover:bg-[var(--primary)]/20 hover:shadow-[0_0_12px_rgba(var(--primary-rgb),0.2)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? '验证中...' : '解锁'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
