import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest, unauthorizedResponse } from '@/lib/admin-auth';
import {
  CHAT_OWNER_COOKIE,
  chatOwnerCookieOptions,
  createChatOwnerToken,
  hasChatOwnerSession,
} from '@/lib/chat-owner-auth';
import { isChatEnabled } from '@/lib/chat-feature';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isChatEnabled()) {
    return NextResponse.json({ success: false, error: '聊天室暂未开放' }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    data: { authenticated: hasChatOwnerSession(request) },
  });
}

export async function POST(request: NextRequest) {
  if (!isChatEnabled()) {
    return NextResponse.json({ success: false, error: '聊天室暂未开放' }, { status: 404 });
  }

  if (!isAdminRequest(request)) return unauthorizedResponse();

  const token = createChatOwnerToken();
  if (!token) return unauthorizedResponse();

  const response = NextResponse.json({
    success: true,
    data: { authenticated: true },
  });
  response.cookies.set(
    CHAT_OWNER_COOKIE,
    token,
    chatOwnerCookieOptions(request)
  );
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!isChatEnabled()) {
    return NextResponse.json({ success: false, error: '聊天室暂未开放' }, { status: 404 });
  }

  const response = NextResponse.json({
    success: true,
    data: { authenticated: false },
  });
  response.cookies.set(CHAT_OWNER_COOKIE, '', {
    ...chatOwnerCookieOptions(request),
    maxAge: 0,
  });
  return response;
}
