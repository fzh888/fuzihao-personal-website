import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { enforceRateLimits } from '@/lib/rate-limit';
import { isChatEnabled } from '@/lib/chat-feature';

export const dynamic = 'force-dynamic';

interface MemberRow {
  user_id: string;
  role: 'owner' | 'moderator' | 'member';
  status: 'active' | 'muted' | 'banned';
  muted_until: string | null;
  joined_at: string;
  updated_at: string;
}

function getAccessToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization') ?? '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : null;
}

/** Verify the caller through Supabase Auth, then let the database provision only that caller. */
export async function POST(request: NextRequest) {
  if (!isChatEnabled()) {
    return NextResponse.json({ success: false, error: '聊天室暂未开放' }, { status: 404 });
  }

  const limited = await enforceRateLimits(request, [
    { scope: 'chat-session', limit: 20, windowSeconds: 60 },
  ]);
  if (limited) return limited;

  const token = getAccessToken(request);
  if (!token) {
    return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });
  }

  try {
    const authClient = getSupabaseClient(token);
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ success: false, error: '登录状态已失效' }, { status: 401 });
    }
    if (user.is_anonymous) {
      return NextResponse.json({ success: false, error: '匿名账号不能进入聊天室' }, { status: 403 });
    }
    if (!user.email_confirmed_at) {
      return NextResponse.json(
        { success: false, error: '请先完成邮箱验证后再进入聊天室' },
        { status: 403 }
      );
    }

    const { data, error: joinError } = await authClient
      .rpc('chat_join_self')
      .single();
    if (joinError) throw new Error(joinError.message);

    return NextResponse.json({
      success: true,
      data: {
        member: data as MemberRow,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '聊天室初始化失败';
    return NextResponse.json(
      { success: false, error: `聊天室初始化失败：${message}` },
      { status: 500 }
    );
  }
}
