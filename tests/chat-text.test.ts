import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CHAT_MESSAGE_LENGTH,
  REDACTED_CHAT_BODY,
  validateChatText,
} from '../src/lib/chat-text';

test('chat accepts ordinary Chinese and mixed-language text', () => {
  assert.equal(validateChatText('今天现场调试进展顺利，PLC 信号也稳定了。'), null);
  assert.equal(validateChatText('Node.js 和 TypeScript 讨论一下'), null);
});

test('chat rejects web links, concealed schemes, and file URIs', () => {
  assert.match(validateChatText('看这里 https://example.com') ?? '', /网页链接/);
  assert.match(validateChatText('访问 www.example.com') ?? '', /网页链接/);
  assert.match(validateChatText('example.com/path') ?? '', /网页链接/);
  assert.match(validateChatText('访问：example.com') ?? '', /网页链接/);
  assert.match(validateChatText('看看example.com/path') ?? '', /网页链接/);
  assert.match(validateChatText('mailto:test@example.com') ?? '', /网页链接/);
  assert.match(validateChatText('file:///C:/secret.txt') ?? '', /网页链接/);
  assert.match(validateChatText('javascript:alert(1)') ?? '', /网页链接/);
});

test('chat enforces non-empty text and the message length boundary', () => {
  assert.equal(validateChatText('   '), '消息不能为空');
  assert.equal(validateChatText('a'.repeat(MAX_CHAT_MESSAGE_LENGTH)), null);
  assert.match(
    validateChatText('a'.repeat(MAX_CHAT_MESSAGE_LENGTH + 1)) ?? '',
    /2000/
  );
});

test('redacted chat placeholder is valid stored content', () => {
  assert.equal(validateChatText(REDACTED_CHAT_BODY), null);
});
