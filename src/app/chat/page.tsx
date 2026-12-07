import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChatClient } from './chat-client';
import { isChatEnabled } from '@/lib/chat-feature';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '聊天室',
  description: '登录后参与的站内纯文字聊天室。',
  robots: { index: false, follow: false, nocache: true },
};

export default function ChatPage() {
  if (!isChatEnabled()) notFound();

  const supabaseUrl = process.env.COZE_SUPABASE_URL ?? '';
  const supabaseAnonKey = process.env.COZE_SUPABASE_ANON_KEY ?? '';

  return (
    <main className="min-h-screen px-4 pb-24 pt-24">
      <div className="mx-auto max-w-6xl">
        <ChatClient supabaseUrl={supabaseUrl} supabaseAnonKey={supabaseAnonKey} />
      </div>
    </main>
  );
}
