import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeLikePattern,
  extractArticleHeadings,
  slugifyHeading,
} from '../src/lib/article-headings';

test('article headings are extracted with stable unique anchors', () => {
  const headings = extractArticleHeadings(`
# 标题

## 快速开始

\`\`\`md
## 代码中的标题不会进入目录
\`\`\`

## 快速开始

### 中文标题：配置 & 部署
`);

  assert.deepEqual(
    headings.map(({ id, text, level }) => ({ id, text, level })),
    [
      { id: '标题', text: '标题', level: 1 },
      { id: '快速开始', text: '快速开始', level: 2 },
      { id: '快速开始-1', text: '快速开始', level: 2 },
      { id: '中文标题配置-部署', text: '中文标题：配置 & 部署', level: 3 },
    ]
  );
});

test('heading slugs support Chinese text and remove formatting', () => {
  assert.equal(slugifyHeading('**安装** `Next.js`'), '安装-nextjs');
  assert.equal(escapeLikePattern('100%_done\\test'), '100\\%\\_done\\\\test');
});
