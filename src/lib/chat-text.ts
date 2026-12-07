export const MAX_CHAT_MESSAGE_LENGTH = 2000;
export const REDACTED_CHAT_BODY = '[该消息已撤回]';

const URL_SCHEME_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\//i;
const HIDDEN_SCHEME_PATTERN = /\b(?:mailto|tel|javascript|data|file):/i;
const WWW_PATTERN = /\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+/i;
const BARE_DOMAIN_PATTERN =
  /(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:ai|app|biz|cc|cn|co|com|dev|edu|gov|info|io|link|ly|me|net|online|org|site|tech|top|tv|xyz)(?=$|[\s/:?#,，。！？!?;；)）])/i;

export function validateChatText(value: string): string | null {
  const body = value.trim();

  if (!body) return '消息不能为空';
  if (body.length > MAX_CHAT_MESSAGE_LENGTH) {
    return `消息不能超过 ${MAX_CHAT_MESSAGE_LENGTH} 字`;
  }
  if (
    URL_SCHEME_PATTERN.test(body) ||
    HIDDEN_SCHEME_PATTERN.test(body) ||
    WWW_PATTERN.test(body) ||
    BARE_DOMAIN_PATTERN.test(body)
  ) {
    return '聊天室只允许纯文字，不能发送网页链接';
  }

  return null;
}
