import { NextResponse, type NextRequest } from 'next/server';
import {
  DIARY_COOKIE,
  accessTokenFor,
  beijingDateKey,
  secondsUntilReset,
  verifyAccessToken,
} from '@/lib/diary-invite';
import {
  consumeLocalRateLimit,
  localRateLimitBucketKey,
} from '@/lib/rate-limit-store';

/** 判断当前请求是否为 https（预览环境常挂在一层代理后面，优先看 x-forwarded-proto） */
function isHttps(request: NextRequest): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return request.nextUrl.protocol === 'https:';
}

function applyAccessCookie(response: NextResponse, request: NextRequest, token: string): void {
  const secure = isHttps(request);
  response.cookies.set(DIARY_COOKIE, token, {
    httpOnly: true,
    // https 下用 none，允许站点被嵌在 iframe（IDE 预览）里时仍可携带
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
    maxAge: secondsUntilReset(),
  });
}

function preventPrivateCaching(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}

/**
 * 工作日记门禁：/work-diary 需要当天的邀请码才能访问。
 *
 * 双通道校验：
 * 1. Cookie（正常顶层访问）
 * 2. URL 上的 `?access=<token>`（预览页面被嵌在 iframe 时，第三方上下文会拒收
 *    SameSite Cookie，导致解锁后立刻被打回，这里用 URL 兜底并顺手补种 Cookie）
 *
 * 未解锁时重定向到解锁页，并把原地址带在 next 参数里。
 */
export async function middleware(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  if (pathname.startsWith('/api/')) {
    const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
    const rule = {
      scope: mutating ? 'api-write' : 'api-read',
      limit: mutating ? 60 : 240,
      windowSeconds: 60,
    };
    const result = consumeLocalRateLimit(
      localRateLimitBucketKey(request, rule),
      rule
    );
    if (!result.allowed) {
      const response = NextResponse.json(
        { success: false, error: '请求过于频繁，请稍后重试' },
        { status: 429 }
      );
      response.headers.set('Retry-After', String(result.retryAfter));
      response.headers.set('X-RateLimit-Limit', String(rule.limit));
      response.headers.set('X-RateLimit-Remaining', '0');
      return response;
    }
    return NextResponse.next();
  }

  // 解锁页本身放行
  if (pathname === '/work-diary/unlock') {
    return NextResponse.next();
  }

  // 通道一：Cookie
  const cookieToken = request.cookies.get(DIARY_COOKIE)?.value;
  if (await verifyAccessToken(cookieToken)) {
    return preventPrivateCaching(NextResponse.next());
  }

  // 通道二：URL token（iframe / 第三方 Cookie 被拒时的兜底）
  const urlToken = searchParams.get('access') ?? undefined;
  if (await verifyAccessToken(urlToken)) {
    const response = NextResponse.next();
    applyAccessCookie(response, request, await accessTokenFor(beijingDateKey()));
    return preventPrivateCaching(response);
  }

  const url = request.nextUrl.clone();
  url.pathname = '/work-diary/unlock';
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/work-diary', '/work-diary/:path*', '/api/:path*'],
};
