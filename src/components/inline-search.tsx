'use client';

import type { FormEvent } from 'react';
import { Loader2, Search, X } from 'lucide-react';

interface InlineSearchProps {
  value: string;
  placeholder: string;
  loading?: boolean;
  onChange: (value: string) => void;
  onSearch: (value: string) => void;
}

export function InlineSearch({
  value,
  placeholder,
  loading = false,
  onChange,
  onSearch,
}: InlineSearchProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(value);
  };

  const handleClear = () => {
    onChange('');
    onSearch('');
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="mb-8 flex flex-col gap-2 rounded-lg border border-white/[0.07] bg-[var(--card)]/70 p-3 backdrop-blur-sm sm:flex-row"
    >
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">在当前页面搜索</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={value}
          maxLength={100}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-11 w-full rounded-md border border-[var(--border)] bg-black/25 pl-9 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-[var(--primary)]/50"
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="清除搜索"
            className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      <button
        type="submit"
        disabled={loading}
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-5 font-mono text-xs text-[var(--primary)] transition-colors hover:bg-[var(--primary)]/15 disabled:cursor-wait disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Search className="h-4 w-4" />
        )}
        {loading ? '搜索中' : '搜索'}
      </button>
    </form>
  );
}
