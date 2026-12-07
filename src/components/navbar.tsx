'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Menu, X } from 'lucide-react';

const navLinks = [
  { href: '/', label: '首页' },
  { href: '/timeline', label: '作品集' },
  { href: '/articles', label: '文章' },
  { href: '/search', label: '搜索' },
  { href: '/wall', label: '吐槽墙' },
  { href: '/contact', label: '关于我' },
];

/** 未进主导航但语义属于某个导航项的二级页 */
const routeAlias: Record<string, string> = {
  '/notes': '/timeline',
  '/portfolio': '/timeline',
};

/** 子路由（如 /articles/xxx）也算命中当前导航项 */
function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  const alias = Object.keys(routeAlias).find(
    (key) => pathname === key || pathname.startsWith(`${key}/`)
  );
  return alias ? routeAlias[alias] === href : false;
}

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <header
      className={cn(
        'fixed top-6 left-0 right-0 z-50 transition-all duration-300',
        scrolled
          ? 'bg-[var(--background-deep)]/80 backdrop-blur-xl border-b border-[var(--primary)]/10 shadow-lg shadow-black/20'
          : 'bg-transparent'
      )}
    >
      <nav className="section-container flex items-center justify-between h-16">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight hover:opacity-80 transition-opacity"
        >
          <span className="art-text text-2xl font-normal leading-none align-middle">
            Banana
          </span>
        </Link>

        {/* Desktop Nav */}
        <ul className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={cn(
                  'px-3 py-2 rounded-md text-sm transition-all duration-200',
                  isActive(pathname, link.href)
                    ? 'text-[var(--primary)] bg-[var(--primary)]/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Mobile Toggle */}
        <button
          className="md:hidden p-2 text-muted-foreground hover:text-[var(--primary)] transition-colors"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden bg-[var(--background-deep)]/95 backdrop-blur-xl border-b border-[var(--primary)]/10">
          <ul className="section-container py-4 flex flex-col gap-1">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={cn(
                    'block px-3 py-2.5 rounded-md text-sm transition-all duration-200',
                    isActive(pathname, link.href)
                      ? 'text-[var(--primary)] bg-[var(--primary)]/10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
