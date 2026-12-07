import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { getAdminPassphrase } from '@/lib/admin-auth';

export const CHAT_OWNER_COOKIE = 'banana_chat_owner';
export const CHAT_OWNER_SESSION_SECONDS = 12 * 60 * 60;

interface OwnerSessionPayload {
  v: 1;
  iat: number;
  exp: number;
}

function encodePayload(payload: OwnerSessionPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`banana-chat-owner:${payload}`)
    .digest('base64url');
}

export function createChatOwnerToken(now = Date.now()): string | null {
  const secret = getAdminPassphrase();
  if (!secret) return null;

  const issuedAt = Math.floor(now / 1000);
  const payload = encodePayload({
    v: 1,
    iat: issuedAt,
    exp: issuedAt + CHAT_OWNER_SESSION_SECONDS,
  });
  return `${payload}.${signPayload(payload, secret)}`;
}

export function verifyChatOwnerToken(token: string | undefined): boolean {
  const secret = getAdminPassphrase();
  if (!secret || !token) return false;

  const [payload, providedSignature] = token.split('.', 2);
  if (!payload || !providedSignature) return false;

  const expectedSignature = signPayload(payload, secret);
  const provided = Buffer.from(providedSignature, 'utf8');
  const expected = Buffer.from(expectedSignature, 'utf8');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as OwnerSessionPayload;
    const now = Math.floor(Date.now() / 1000);
    return (
      parsed.v === 1 &&
      Number.isInteger(parsed.iat) &&
      Number.isInteger(parsed.exp) &&
      parsed.iat <= now + 60 &&
      parsed.exp > now
    );
  } catch {
    return false;
  }
}

export function hasChatOwnerSession(request: NextRequest): boolean {
  return verifyChatOwnerToken(request.cookies.get(CHAT_OWNER_COOKIE)?.value);
}

export function chatOwnerCookieOptions(request: NextRequest) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: CHAT_OWNER_SESSION_SECONDS,
  };
}
