'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Mail } from 'lucide-react';

const QQ_EMAIL = 'fuzihao888@qq.com';
const GITHUB_URL = 'https://github.com/fzh888';
const BILIBILI_URL = 'https://space.bilibili.com/670254935';

/** Bilibili 风格小电视图标（lucide 无品牌图标，这里手绘线条版） */
function BilibiliIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7.5 3.5 10 6.5M16.5 3.5 14 6.5" />
      <rect x="3" y="6.5" width="18" height="12.5" rx="3.5" />
      <path d="M9 11v1.6M15 11v1.6" />
    </svg>
  );
}

const iconButtonClass =
  'group relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.02] text-muted-foreground transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-[var(--primary)]/40 hover:text-[var(--primary)] hover:shadow-[0_0_18px_rgba(var(--primary-rgb),0.18)]';

export function Footer() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(QQ_EMAIL);
    } catch {
      // 剪贴板不可用时退化为选中提示
      window.prompt('复制邮箱：', QQ_EMAIL);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <footer className="relative z-10 mt-auto border-t border-[var(--primary)]/10">
      {/* 社交图标 */}
      <div className="section-container flex justify-center pt-8">
        <div className="flex items-center gap-5">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub 主页"
            title="GitHub"
            className={iconButtonClass}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.55v-2.1c-3.2.7-3.88-1.4-3.88-1.4-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.4-5.26 5.69.41.36.78 1.05.78 2.12v3.14c0 .3.2.66.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
            </svg>
          </a>

          <a
            href={BILIBILI_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="B 站主页"
            title="Bilibili"
            className={iconButtonClass}
          >
            <BilibiliIcon size={19} />
          </a>

          <button
            type="button"
            onClick={handleCopyEmail}
            aria-label={`复制邮箱 ${QQ_EMAIL}`}
            className={iconButtonClass}
          >
            {copied ? (
              <Check size={18} className="text-[var(--primary)]" />
            ) : (
              <Mail size={18} />
            )}
            {/* hover 显示邮箱 / 复制成功提示 */}
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded border border-white/10 bg-[var(--background-deep)]/95 px-2.5 py-1 font-mono text-[10px] text-muted-foreground opacity-0 shadow-lg backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100">
              {copied ? '已复制到剪贴板' : QQ_EMAIL}
            </span>
          </button>
        </div>
      </div>

      <div className="section-container flex flex-col md:flex-row items-center justify-between gap-4 py-8">
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <span className="font-['Pacifico'] text-gradient text-base">Banana</span>
          <span className="text-white/10 mx-1">|</span>
          <span className="font-mono text-xs text-white/30">INFINITE PROGRESS ENGINE</span>
        </div>
        <div className="flex flex-col items-center gap-2 md:items-end">
          <nav aria-label="隐私与条款" className="flex items-center gap-4 text-[11px] font-mono">
            <Link
              href="/privacy"
              className="text-muted-foreground transition-colors hover:text-[var(--primary)]"
            >
              隐私说明
            </Link>
            <Link
              href="/terms"
              className="text-muted-foreground transition-colors hover:text-[var(--primary)]"
            >
              网站条款
            </Link>
          </nav>
          <div className="text-[10px] font-mono text-white/15">
            &copy; {new Date().getFullYear()} Banana. System running...
          </div>
        </div>
      </div>
    </footer>
  );
}
