import { NextResponse } from 'next/server';
import {
  DIARY_COOKIE,
  accessTokenFor,
  beijingDateKey,
  normalizeCode,
  secondsUntilReset,
  todayCode,
} from '@/lib/diary-invite';
import { enforceRateLimits } from '@/lib/rate-limit';

/** 校验今日邀请码，通过后下发当日访问 Cookie，并把 token 一并返回给前端做 URL 兜底 */
export async function POST(request: Request) {
  const limited = await enforceRateLimits(request, [
    { scope: 'work-diary-unlock', limit: 5, windowSeconds: 600 },
  ]);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const raw = typeof body?.code === 'string' ? body.code : '';
  const code = normalizeCode(raw);

  if (code.length === 0) {
    return NextResponse.json(
      { success: false, error: 'EMPTY_CODE', message: '请输入邀请码' },
      { status: 400 }
    );
  }

  const expected = await todayCode();
  if (code !== expected) {
    return NextResponse.json(
      { success: false, error: 'INVALID_CODE', message: '邀请码不正确或已过期' },
      { status: 401 }
    );
  }

  const token = await accessTokenFor(beijingDateKey());
  const expiresIn = secondsUntilReset();

  // 预览环境站点可能被嵌在 iframe 中，https 下用 SameSite=None 才能写入
  const forwardedProto = request.headers.get('x-forwarded-proto') ?? '';
  const secure =
    forwardedProto.split(',')[0].trim() === 'https' ||
    new URL(request.url).protocol === 'https:';

  const response = NextResponse.json({ success: true, data: { token, expiresIn } });
  response.cookies.set(DIARY_COOKIE, token, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
    maxAge: expiresIn,
  });
  return response;
}
