/**
 * 工作日记「邀请码」门禁
 *
 * 规则：
 * - 邀请码按天轮换（以北京时间 UTC+8 的日期为界），由 HMAC-SHA256 从日期派生，
 *   服务端可离线校验，无需数据库存储；密钥来自环境变量 DIARY_INVITE_SECRET。
 * - 未配置足够强的 DIARY_INVITE_SECRET 时拒绝生成或验证任何令牌，禁止使用默认密钥。
 * - 验证通过后下发 HttpOnly Cookie（存当日访问 token，与邀请码互相独立、无法反推），
 *   次日 00:00 自动失效，需要重新输入当天邀请码。
 */

export const DIARY_COOKIE = 'wd_access';

/** 邀请码使用的可读字母表（去掉易混淆的 0/O/1/I） */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DAY_MS = 24 * 60 * 60 * 1000;
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

export const MIN_DIARY_INVITE_SECRET_LENGTH = 32;

function secret(): string {
  const env = process.env.DIARY_INVITE_SECRET?.trim();
  if (!env || env.length < MIN_DIARY_INVITE_SECRET_LENGTH) {
    throw new Error(
      `DIARY_INVITE_SECRET must contain at least ${MIN_DIARY_INVITE_SECRET_LENGTH} characters`
    );
  }
  return env;
}

async function hmacHex(message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** 恒定时间比较，避免时序侧信道 */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** 北京时间日期键：YYYY-MM-DD */
export function beijingDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + BEIJING_OFFSET_MS).toISOString().slice(0, 10);
}

/** 指定日期键对应的邀请码（6 位大写，易读无歧义） */
export async function inviteCodeFor(dateKey: string): Promise<string> {
  const hex = await hmacHex(`code:${dateKey}`);
  let out = '';
  for (let i = 0; i < 6; i++) {
    const chunk = hex.slice(i * 5, i * 5 + 5);
    out += ALPHABET[parseInt(chunk, 16) % ALPHABET.length];
  }
  return out;
}

/** 今日邀请码 */
export function todayCode(now: Date = new Date()): Promise<string> {
  return inviteCodeFor(beijingDateKey(now));
}

/** 明日邀请码（供站长提前告知） */
export function tomorrowCode(now: Date = new Date()): Promise<string> {
  return inviteCodeFor(beijingDateKey(new Date(now.getTime() + DAY_MS)));
}

/** 归一化用户输入：去空格、转大写 */
export function normalizeCode(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

/** 当日访问 token（写入 Cookie），与邀请码互相独立 */
export async function accessTokenFor(dateKey: string): Promise<string> {
  const sig = await hmacHex(`token:${dateKey}`);
  return `${dateKey}.${sig.slice(0, 32)}`;
}

/** 校验 Cookie 中的访问 token 是否为当日的有效 token */
export async function verifyAccessToken(
  token: string | undefined,
  now: Date = new Date()
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [dateKey, sig] = parts;
  if (dateKey !== beijingDateKey(now)) return false;
  const expected = await accessTokenFor(dateKey);
  return safeEqual(token, expected);
}

/** 距离次日北京时间 00:00 还有多少秒（用于 Cookie maxAge） */
export function secondsUntilReset(now: Date = new Date()): number {
  const nextMidnight =
    Math.floor((now.getTime() + BEIJING_OFFSET_MS) / DAY_MS + 1) * DAY_MS - BEIJING_OFFSET_MS;
  return Math.max(60, Math.floor((nextMidnight - now.getTime()) / 1000));
}
