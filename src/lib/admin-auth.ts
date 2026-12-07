import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual as nodeTimingSafeEqual } from 'node:crypto';

/**
 * 管理口令鉴权
 *
 * 口令来源：环境变量 ADMIN_PASSPHRASE。
 * 未配置或强度不足时拒绝所有管理请求，禁止回退到源码内的默认口令。
 * 所有写操作（POST/PUT/DELETE）必须携带请求头 x-admin-pass 且与口令匹配；
 * GET 为公开只读，供前台展示页使用，无需鉴权。
 */

export const ADMIN_PASS_HEADER = 'x-admin-pass';

export const SESSION_KEY = 'banana_admin_pass';

export const MIN_ADMIN_PASSPHRASE_LENGTH = 20;

export function getAdminPassphrase(): string | null {
  const env = process.env.ADMIN_PASSPHRASE?.trim();
  return env && env.length >= MIN_ADMIN_PASSPHRASE_LENGTH ? env : null;
}

/**
 * 先做固定长度摘要再使用 Node 的恒定时间比较。
 * 这样既不会泄漏口令长度，也不依赖 JavaScript 字符串循环的时序特性。
 */
function timingSafeEqual(a: string, b: string): boolean {
  const providedHash = createHash('sha256').update(a, 'utf8').digest();
  const expectedHash = createHash('sha256').update(b, 'utf8').digest();
  return nodeTimingSafeEqual(providedHash, expectedHash);
}

/** 校验请求是否携带正确的管理口令 */
export function isAdminRequest(request: NextRequest): boolean {
  const expected = getAdminPassphrase();
  if (!expected) return false;

  const provided = request.headers.get(ADMIN_PASS_HEADER) ?? '';
  if (!provided) return false;
  return timingSafeEqual(provided, expected);
}

/** 未配置密钥时返回 503；口令错误时返回 401 */
export function unauthorizedResponse(): NextResponse {
  if (!getAdminPassphrase()) {
    return NextResponse.json(
      {
        success: false,
        error: 'ADMIN_AUTH_NOT_CONFIGURED',
        message: `服务端未配置至少 ${MIN_ADMIN_PASSPHRASE_LENGTH} 位的 ADMIN_PASSPHRASE`,
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      error: 'UNAUTHORIZED',
      message: '需要管理员口令（x-admin-pass）',
    },
    { status: 401 }
  );
}
