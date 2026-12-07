export function isChatEnabled(): boolean {
  return process.env.CHAT_ENABLED === 'true';
}
