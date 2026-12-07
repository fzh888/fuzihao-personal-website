/** 吐槽墙媒体附件：一条吐槽最多 9 张图片 / 视频，像朋友圈九宫格 */

export interface WallMediaItem {
  url: string;
  type: 'image' | 'video';
  poster?: string;
}

import { isAllowedMediaUrl } from '@/lib/media-url';

export const MAX_WALL_MEDIA = 9;

/** 服务端清洗：只保留合法的 http(s) 资源，最多 9 条 */
export function normalizeWallMedia(input: unknown): WallMediaItem[] {
  if (!Array.isArray(input)) return [];

  const result: WallMediaItem[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (!isAllowedMediaUrl(item.url)) continue;

    const url = item.url.trim();
    const type: WallMediaItem['type'] = item.type === 'video' ? 'video' : 'image';
    const poster = isAllowedMediaUrl(item.poster) ? item.poster.trim() : undefined;

    result.push(poster ? { url, type, poster } : { url, type });
    if (result.length >= MAX_WALL_MEDIA) break;
  }
  return result;
}

/** 从存储记录里安全读取 media 字段 */
export function readWallMedia(value: unknown): WallMediaItem[] {
  return normalizeWallMedia(value);
}
