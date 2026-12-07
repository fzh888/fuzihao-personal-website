import type { Metadata } from 'next';
import { getDb } from '@/lib/supabase';
import { absoluteUrl } from '@/lib/site';

interface Subject {
  id: string;
  name: string;
  summary: string | null;
  created_at: string;
}

async function getSubject(id: string): Promise<Subject | null> {
  try {
    const { data } = await getDb()
      .from('note_subjects')
      .select('id, name, summary, created_at')
      .eq('id', id)
      .maybeSingle();
    return (data as Subject | null) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const subject = await getSubject(id);
  if (!subject) {
    return { robots: { index: false, follow: false } };
  }

  const description = subject.summary || `${subject.name} 的学习笔记与每日记录。`;
  return {
    title: `${subject.name} · 学习笔记`,
    description,
    alternates: { canonical: `/notes/${subject.id}` },
    openGraph: {
      type: 'website',
      url: absoluteUrl(`/notes/${subject.id}`),
      title: `${subject.name} · 学习笔记`,
      description,
    },
  };
}

export default async function NoteDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const subject = await getSubject(id);
  const jsonLd = subject
    ? JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: subject.name,
        description: subject.summary ?? undefined,
        url: absoluteUrl(`/notes/${subject.id}`),
        dateCreated: subject.created_at,
        learningResourceType: '学习笔记',
      }).replace(/</g, '\\u003c')
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      {children}
    </>
  );
}
