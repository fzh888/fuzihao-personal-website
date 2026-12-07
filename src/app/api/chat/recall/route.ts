import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient, getSupabaseServiceRoleKey } from '@/storage/database/supabase-client';
import { REDACTED_CHAT_BODY } from '@/lib/chat-text';
import { enforceRateLimits } from '@/lib/rate-limit';
import { isChatEnabled } from '@/lib/chat-feature';

export const dynamic = 'force-dynamic';

function jsonError(message: string, status = 400) {
  return NextResponse.json({ success: false, error: message }, { status });
}

function getAccessToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization') ?? '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : null;
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return false;
  if (!origin) return true;
  if (origin === 'null') return fetchSite === 'same-origin' || fetchSite === 'same-site';

  try {
    const originUrl = new URL(origin);
    const forwardedHost =
      request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
      request.headers.get('host') ||
      request.nextUrl.host;
    const forwardedProtocol =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      request.nextUrl.protocol.replace(':', '');
    return (
      originUrl.host === forwardedHost &&
      originUrl.protocol === `${forwardedProtocol}:`
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isChatEnabled()) return jsonError('聊天室暂未开放', 404);

  const limitedByIp = await enforceRateLimits(request, [
    { scope: 'chat-recall-ip', limit: 30, windowSeconds: 60 },
  ]);
  if (limitedByIp) return limitedByIp;

  if (!sameOrigin(request)) return jsonError('请求来源无效', 403);

  const token = getAccessToken(request);
  if (!token) return jsonError('请先登录', 401);
  if (!getSupabaseServiceRoleKey()) return jsonError('聊天室服务端密钥未配置', 503);

  let messageId: number;
  try {
    const input = (await request.json()) as { messageId?: unknown };
    messageId = Number(input.messageId);
  } catch {
    return jsonError('请求内容无效');
  }
  if (!Number.isSafeInteger(messageId) || messageId <= 0) {
    return jsonError('消息编号无效');
  }

  try {
    const authClient = getSupabaseClient(token);
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);
    if (authError || !user) return jsonError('登录状态已失效', 401);
    if (user.is_anonymous || !user.email_confirmed_at) {
      return jsonError('需要已验证的登录账号', 403);
    }

    const limitedByUser = await enforceRateLimits(request, [
      {
        scope: 'chat-recall-user',
        limit: 10,
        windowSeconds: 60,
        identity: user.id,
      },
    ]);
    if (limitedByUser) return limitedByUser;

    const db = getSupabaseClient();
    const { data: caller, error: callerError } = await db
      .from('chat_members')
      .select('role, status')
      .eq('user_id', user.id)
      .maybeSingle();
    if (callerError) throw new Error(callerError.message);
    if (!caller || !['active', 'muted'].includes(caller.status)) {
      return jsonError('需要有效的聊天室成员身份', 403);
    }

    const { data: message, error: messageError } = await db
      .from('chat_messages')
      .select('sender_id, status')
      .eq('id', messageId)
      .maybeSingle();
    if (messageError) throw new Error(messageError.message);
    if (!message || message.status !== 'visible') {
      return jsonError('消息不存在或已撤回', 404);
    }

    let senderRole: string | null = null;
    if (message.sender_id) {
      const { data: sender, error: senderError } = await db
        .from('chat_members')
        .select('role')
        .eq('user_id', message.sender_id)
        .maybeSingle();
      if (senderError) throw new Error(senderError.message);
      senderRole = sender?.role ?? null;
    }

    const canRecall =
      caller.role === 'owner' ||
      message.sender_id === user.id ||
      (caller.role === 'moderator' && senderRole === 'member');
    if (!canRecall) return jsonError('无权撤回这条消息', 403);

    const { data: updated, error: updateError } = await db
      .from('chat_messages')
      .update({
        body: REDACTED_CHAT_BODY,
        status: 'recalled',
        recalled_at: new Date().toISOString(),
        recalled_by: user.id,
      })
      .eq('id', messageId)
      .eq('status', 'visible')
      .select('id')
      .maybeSingle();
    if (updateError) throw new Error(updateError.message);
    if (!updated) return jsonError('消息已被撤回', 409);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '撤回失败';
    return jsonError(message, 500);
  }
}
