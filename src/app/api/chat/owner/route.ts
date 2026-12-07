import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient, getSupabaseServiceRoleKey } from '@/storage/database/supabase-client';
import { hasChatOwnerSession } from '@/lib/chat-owner-auth';
import { REDACTED_CHAT_BODY, validateChatText } from '@/lib/chat-text';
import { enforceRateLimits } from '@/lib/rate-limit';
import { isChatEnabled } from '@/lib/chat-feature';

export const dynamic = 'force-dynamic';

interface OwnerAction {
  action?: string;
  body?: string;
  messageId?: number;
  userId?: string;
  minutes?: number;
  title?: string;
  announcement?: string;
  membersCanSend?: boolean;
}

function jsonError(message: string, status = 400) {
  return NextResponse.json({ success: false, error: message }, { status });
}

function ownerDatabase() {
  if (!getSupabaseServiceRoleKey()) {
    throw new Error('COZE_SUPABASE_SERVICE_ROLE_KEY is not set');
  }
  return getSupabaseClient();
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return false;
  if (!origin) return true;
  if (origin === 'null') {
    return fetchSite === 'same-origin' || fetchSite === 'same-site';
  }

  try {
    const originUrl = new URL(origin);
    const forwardedHost =
      request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
      request.headers.get('host') ||
      request.nextUrl.host;
    const forwardedProtocol =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      request.nextUrl.protocol.replace(':', '');
    const requestHost = new URL(
      `${forwardedProtocol}://${forwardedHost}`
    );

    if (
      originUrl.host === requestHost.host &&
      originUrl.protocol === requestHost.protocol
    ) {
      return true;
    }

    // The local preview can be opened through either loopback hostname.
    const isLoopback = (hostname: string) =>
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]';
    return (
      isLoopback(originUrl.hostname) &&
      isLoopback(requestHost.hostname) &&
      originUrl.port === requestHost.port
    );
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  if (!isChatEnabled()) return jsonError('聊天室暂未开放', 404);

  const limited = await enforceRateLimits(request, [
    { scope: 'chat-owner-read', limit: 60, windowSeconds: 60 },
  ]);
  if (limited) return limited;

  if (!hasChatOwnerSession(request)) return jsonError('站主认证无效', 401);
  try {
    const db = ownerDatabase();
    const [{ data: members, error: memberError }, { data: profiles, error: profileError }] =
      await Promise.all([
        db
          .from('chat_members')
          .select('user_id, role, status, muted_until, joined_at, updated_at'),
        db.from('profiles').select('id, display_name, avatar_path'),
      ]);
    if (memberError) throw new Error(memberError.message);
    if (profileError) throw new Error(profileError.message);
    return NextResponse.json({
      success: true,
      data: { members: members ?? [], profiles: profiles ?? [] },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '站主成员列表加载失败';
    return jsonError(
      message.includes('SERVICE_ROLE_KEY') ? '聊天室站主服务端密钥未配置' : message,
      503
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isChatEnabled()) return jsonError('聊天室暂未开放', 404);

  const limited = await enforceRateLimits(request, [
    { scope: 'chat-owner-write', limit: 30, windowSeconds: 60 },
  ]);
  if (limited) return limited;

  if (!hasChatOwnerSession(request)) return jsonError('站主认证无效', 401);
  if (!sameOrigin(request)) return jsonError('请求来源无效', 403);

  let input: OwnerAction;
  try {
    input = (await request.json()) as OwnerAction;
  } catch {
    return jsonError('请求内容无效');
  }

  try {
    const db = ownerDatabase();
    switch (input.action) {
      case 'send': {
        const body = typeof input.body === 'string' ? input.body.trim() : '';
        const textError = validateChatText(body);
        if (textError) return jsonError(textError);
        const { data, error } = await db
          .from('chat_messages')
          .insert({
            body,
            sender_id: null,
            sender_name: '站主',
            status: 'visible',
          })
          .select(
            'id, sender_id, sender_name, body, status, created_at, recalled_at, recalled_by'
          )
          .single();
        if (error) throw new Error(error.message);
        return NextResponse.json({ success: true, data });
      }

      case 'recall': {
        if (!Number.isInteger(input.messageId)) return jsonError('消息编号无效');
        const { data, error } = await db
          .from('chat_messages')
          .update({
            body: REDACTED_CHAT_BODY,
            status: 'recalled',
            recalled_at: new Date().toISOString(),
            recalled_by: null,
          })
          .eq('id', input.messageId)
          .eq('status', 'visible')
          .select('id')
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) return jsonError('消息不存在或已撤回', 404);
        return NextResponse.json({ success: true });
      }

      case 'mute': {
        if (!input.userId) return jsonError('成员编号无效');
        if (
          !Number.isInteger(input.minutes) ||
          Number(input.minutes) < 1 ||
          Number(input.minutes) > 10080
        ) {
          return jsonError('禁言时长无效');
        }
        const { data: target, error: targetError } = await db
          .from('chat_members')
          .select('role, status')
          .eq('user_id', input.userId)
          .maybeSingle();
        if (targetError) throw new Error(targetError.message);
        if (!target) return jsonError('成员不存在', 404);
        if (target.role === 'owner') return jsonError('不能禁言站主', 403);
        const { error } = await db
          .from('chat_members')
          .update({
            status: 'muted',
            muted_until: new Date(
              Date.now() + Number(input.minutes) * 60_000
            ).toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', input.userId);
        if (error) throw new Error(error.message);
        return NextResponse.json({ success: true });
      }

      case 'unmute':
      case 'remove':
      case 'restore': {
        if (!input.userId) return jsonError('成员编号无效');
        const { data: target, error: targetError } = await db
          .from('chat_members')
          .select('role, status')
          .eq('user_id', input.userId)
          .maybeSingle();
        if (targetError) throw new Error(targetError.message);
        if (!target) return jsonError('成员不存在', 404);
        if (target.role === 'owner') return jsonError('不能修改站主权限', 403);

        const patch =
          input.action === 'remove'
            ? { status: 'banned', muted_until: null }
            : { status: 'active', muted_until: null };
        const { error } = await db
          .from('chat_members')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('user_id', input.userId);
        if (error) throw new Error(error.message);
        return NextResponse.json({ success: true });
      }

      case 'updateRoom': {
        const title = typeof input.title === 'string' ? input.title.trim() : '';
        const announcement =
          typeof input.announcement === 'string' ? input.announcement : '';
        if (title.length < 1 || title.length > 80) return jsonError('群名称需为 1-80 字');
        if (announcement.length > 1000) return jsonError('群公告过长');
        if (typeof input.membersCanSend !== 'boolean') return jsonError('群设置无效');
        const { error } = await db
          .from('chat_room')
          .update({
            title,
            announcement,
            members_can_send: input.membersCanSend,
            updated_at: new Date().toISOString(),
          })
          .eq('id', 'main');
        if (error) throw new Error(error.message);
        return NextResponse.json({ success: true });
      }

      default:
        return jsonError('未知的站主操作');
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '站主操作失败';
    return jsonError(
      message.includes('SERVICE_ROLE_KEY') ? '聊天室站主服务端密钥未配置' : message,
      503
    );
  }
}
