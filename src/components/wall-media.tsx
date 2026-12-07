'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import type { WallMediaItem } from '@/lib/wall-media';

interface WallMediaProps {
  media: WallMediaItem[];
}

/** 吐槽配图 / 视频：九宫格排布 + 点击放大 */
export function WallMedia({ media }: WallMediaProps) {
  const [active, setActive] = useState<number | null>(null);

  const close = useCallback(() => setActive(null), []);
  const prev = useCallback(() => {
    setActive((current) => (current === null ? null : (current - 1 + media.length) % media.length));
  }, [media.length]);
  const next = useCallback(() => {
    setActive((current) => (current === null ? null : (current + 1) % media.length));
  }, [media.length]);

  useEffect(() => {
    if (active === null) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') prev();
      if (event.key === 'ArrowRight') next();
    };

    document.addEventListener('keydown', onKey);
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = original;
    };
  }, [active, close, prev, next]);

  if (media.length === 0) return null;

  const single = media.length === 1;
  const columns = media.length === 2 ? 'grid-cols-2' : 'grid-cols-3';

  return (
    <>
      <div className={`mt-3 grid gap-1.5 overflow-hidden rounded-md ${single ? 'grid-cols-1' : columns}`}>
        {media.map((item, i) => (
          <button
            key={`${item.url}-${i}`}
            type="button"
            onClick={() => setActive(i)}
            className={`group relative overflow-hidden rounded-md border border-white/[0.06] bg-black/40 transition-colors hover:border-[var(--primary)]/40 ${
              single ? 'aspect-[4/3]' : 'aspect-square'
            }`}
            aria-label={item.type === 'video' ? `播放视频 ${i + 1}` : `查看大图 ${i + 1}`}
          >
            {item.type === 'video' ? (
              <>
                {item.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.poster}
                    alt={`视频封面 ${i + 1}`}
                    className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
                    loading="lazy"
                  />
                ) : (
                  <video
                    src={`${item.url}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover opacity-70 transition-opacity group-hover:opacity-100"
                  />
                )}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--primary)]/50 bg-black/50 backdrop-blur-sm">
                    <Play className="h-4 w-4 text-[var(--primary)]" />
                  </span>
                </span>
              </>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.url}
                alt={`吐槽配图 ${i + 1}`}
                className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                loading="lazy"
              />
            )}
          </button>
        ))}
      </div>

      {active !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={close}
          >
          <button
            type="button"
            onClick={close}
            className="absolute right-5 top-5 rounded-md border border-white/10 bg-white/[0.04] p-2 text-muted-foreground transition-colors hover:text-foreground"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>

          {media.length > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  prev();
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-white/[0.04] p-2 text-muted-foreground transition-colors hover:text-[var(--primary)] md:left-6"
                aria-label="上一张"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  next();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-white/[0.04] p-2 text-muted-foreground transition-colors hover:text-[var(--primary)] md:right-6"
                aria-label="下一张"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <div
            className="max-h-[86vh] max-w-[92vw]"
            onClick={(event) => event.stopPropagation()}
          >
            {media[active].type === 'video' ? (
              <video
                src={media[active].url}
                poster={media[active].poster}
                controls
                autoPlay
                playsInline
                className="max-h-[86vh] max-w-[92vw] rounded-md border border-white/10"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={media[active].url}
                alt={`吐槽配图 ${active + 1}`}
                className="max-h-[86vh] max-w-[92vw] rounded-md border border-white/10 object-contain"
              />
            )}
          </div>

          {media.length > 1 && (
            <span className="absolute bottom-6 font-mono text-xs text-muted-foreground">
              {active + 1} / {media.length}
            </span>
          )}
          </div>,
          document.body
        )}
    </>
  );
}
