const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000';

export const SITE_URL = configuredUrl.replace(/\/+$/, '');
export const SITE_NAME = 'Banana';
export const SITE_DESCRIPTION =
  'Banana的个人网站 - 工业机器人现场交付工程师 / 视觉内容全栈创作者。';

export function absoluteUrl(path = '/'): string {
  return new URL(path, `${SITE_URL}/`).toString();
}
