import { NextRequest, NextResponse } from 'next/server';
import { getStorage } from '@/lib/storage';
import { enforceRateLimits } from '@/lib/rate-limit';

const PUBLIC_FOLDERS = new Set(['articles', 'notes', 'timeline', 'wall']);
const MEDIA_URL_TTL_SECONDS = 5 * 60;

function isValidPublicKey(key: string): boolean {
  if (!key || key.length > 512 || key.includes('..') || /[\u0000-\u001f\u007f]/.test(key)) {
    return false;
  }
  const folder = key.split('/')[0];
  return PUBLIC_FOLDERS.has(folder) && key.startsWith(`${folder}/`);
}

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimits(request, [
    { scope: 'media-read', limit: 120, windowSeconds: 60 },
  ]);
  if (limited) return limited;

  const key = request.nextUrl.searchParams.get('key') ?? '';
  if (!isValidPublicKey(key)) {
    return NextResponse.json({ success: false, error: '无效的媒体地址' }, { status: 400 });
  }

  try {
    const signedUrl = await getStorage().generatePresignedUrl({
      key,
      expireTime: MEDIA_URL_TTL_SECONDS,
    });
    const response = NextResponse.redirect(signedUrl, 302);
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return response;
  } catch {
    return NextResponse.json({ success: false, error: '媒体读取失败' }, { status: 503 });
  }
}
