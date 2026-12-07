import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest, unauthorizedResponse } from '@/lib/admin-auth';
import { secondsUntilReset, todayCode, tomorrowCode } from '@/lib/diary-invite';

/** 站长专用：查看今日 / 明日邀请码 */
export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  return NextResponse.json({
    success: true,
    data: {
      today: await todayCode(),
      tomorrow: await tomorrowCode(),
      resetsIn: secondsUntilReset(),
    },
  });
}
