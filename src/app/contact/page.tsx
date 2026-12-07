import { SectionHeader } from '@/components/section-header';
import { FadeIn } from '@/components/fade-in';
import { getDb } from '@/lib/supabase';
import {
  DEFAULT_PROFILE_INTRO,
  splitIntroParagraphs,
  tokenizeIntroLine,
} from '@/lib/profile-intro';
import { FileText, ArrowRight, Lock } from 'lucide-react';
import { SecretAdminTrigger } from '@/components/secret-admin-trigger';

export const dynamic = 'force-dynamic';

/** 兜底标签：数据库不可用时保证页面仍能正常展示 */
const FALLBACK_STRENGTHS = [
  'Premiere Pro',
  'After Effects',
  'AutoCAD',
  'PLC 调试',
  '数据复盘',
  '素材设计',
];

/** 读取后台维护的能力标签（/contact/manage?tab=tags），顺序即 sort_order */
async function getStrengths(): Promise<string[]> {
  try {
    const { data, error } = await getDb()
      .from('profile_tags')
      .select('label')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);

    const labels = ((data ?? []) as { label: string }[])
      .map((row) => row.label)
      .filter((label): label is string => Boolean(label && label.trim()));

    return labels.length > 0 ? labels : FALLBACK_STRENGTHS;
  } catch (error) {
    console.error('Failed to fetch profile tags:', error);
    return FALLBACK_STRENGTHS;
  }
}

/**
 * 读取后台维护的自我介绍（单例，/contact/manage?tab=intro）。
 * 空内容或查询失败时回退默认文案，保证页面永远有话说。
 */
async function getIntro(): Promise<string> {
  try {
    const { data, error } = await getDb()
      .from('profile_intro')
      .select('content')
      .eq('id', 'default')
      .maybeSingle();

    if (error) throw new Error(error.message);

    const content = typeof data?.content === 'string' ? data.content : '';
    return content.trim().length > 0 ? content : DEFAULT_PROFILE_INTRO;
  } catch (error) {
    console.error('Failed to fetch profile intro:', error);
    return DEFAULT_PROFILE_INTRO;
  }
}

export default async function ContactPage() {
  const [strengths, intro] = await Promise.all([getStrengths(), getIntro()]);
  const introParagraphs = splitIntroParagraphs(intro);

  return (
    <div className="min-h-screen pt-24 pb-20">
      <div className="section-container">
        <SectionHeader
          title="关于我"
          subtitle="对世间一切事与物感到好奇——万物皆有趣"
          highlight="ABOUT"
        />

        <FadeIn>
          <div className="glass-card neon-border p-6 md:p-8">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h3 className="text-[10px] font-mono text-[var(--primary)]/60 uppercase tracking-[0.2em]">
                <SecretAdminTrigger>
                  <span>&gt; PROFILE</span>
                </SecretAdminTrigger>
              </h3>
              <a
                href="/work-diary"
                title="需要邀请码查看"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--primary)] font-mono text-xs hover:bg-[var(--primary)]/20 hover:shadow-[0_0_20px_rgba(var(--primary-rgb),0.15)] transition-all shrink-0"
              >
                <FileText size={14} />
                简历
                <Lock size={11} className="opacity-60" />
                <ArrowRight size={12} className="opacity-60" />
              </a>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="md:col-span-2 space-y-4">
                {introParagraphs.map((paragraph, paragraphIndex) => (
                  <p
                    key={`${paragraphIndex}-${paragraph.slice(0, 12)}`}
                    className="text-sm leading-relaxed text-muted-foreground"
                  >
                    {tokenizeIntroLine(paragraph.replace(/\n/g, ' ')).map((token, tokenIndex) => {
                      if (token.brand) {
                        return (
                          <span key={tokenIndex} className="text-[var(--primary)] font-mono">
                            {token.text}
                          </span>
                        );
                      }
                      if (token.bold) {
                        return (
                          <strong key={tokenIndex} className="font-semibold text-foreground">
                            {token.text}
                          </strong>
                        );
                      }
                      return <span key={tokenIndex}>{token.text}</span>;
                    })}
                  </p>
                ))}
              </div>
              <div>
                <div className="text-[10px] font-mono text-[var(--accent)]/60 uppercase tracking-[0.2em] mb-3">
                  &gt; STRENGTHS
                </div>
                <div className="flex flex-wrap gap-2">
                  {strengths.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded border border-[var(--primary)]/20 bg-[var(--primary)]/[0.06] text-[11px] font-mono text-[var(--primary)]/80"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
