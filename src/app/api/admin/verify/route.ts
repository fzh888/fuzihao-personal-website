import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest, unauthorizedResponse } from '@/lib/admin-auth';
import { enforceRateLimits } from '@/lib/rate-limit';

/** 管理口令验证：口令正确返回 200，错误返回 401 */
export async function POST(request: NextRequest) {
  const limited = await enforceRateLimits(request, [
    { scope: 'admin-verify', limit: 5, windowSeconds: 600 },
  ]);
  if (limited) return limited;

  if (isAdminRequest(request)) {
    return NextResponse.json({ success: true });
  }
  return unauthorizedResponse();
}
