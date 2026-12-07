import { FadeIn } from '@/components/fade-in';
import { GlitchText } from '@/components/glitch-text';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  highlight?: string;
}

export function SectionHeader({ title, subtitle, highlight }: SectionHeaderProps) {
  return (
    <FadeIn className="mb-12 md:mb-16">
      <div className="flex items-center gap-3 mb-3">
        <span className="text-[10px] font-mono text-[var(--primary)]/50 tracking-[0.2em]">
          &gt; {highlight || 'MODULE'}
        </span>
        <div className="flex-1 h-px bg-gradient-to-r from-[var(--primary)]/20 to-transparent" />
      </div>
      <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
        <GlitchText className="text-gradient">{title}</GlitchText>
      </h1>
      {subtitle && (
        <p className="mt-3 text-muted-foreground text-sm md:text-base max-w-2xl font-mono tracking-[0.04em]">
          <span className="text-[var(--primary)]/60">{'//'}</span> {subtitle}
        </p>
      )}
    </FadeIn>
  );
}
