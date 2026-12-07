import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Children,
  isValidElement,
  type ReactNode,
} from 'react';
import { isAllowedMediaUrl } from '@/lib/media-url';
import {
  extractArticleHeadings,
  slugifyHeading,
  type ArticleHeading,
} from '@/lib/article-headings';
import { CodeBlock } from '@/components/code-block';

/**
 * 统一 Markdown 渲染器（GFM / GitHub 标准语法）
 * - 支持标题、有序/无序列表、表格、图片、引用、分割线、代码块、任务列表、删除线、自动链接
 * - 全部由 React 元素输出，不使用 dangerouslySetInnerHTML，天然免疫 HTML 注入
 * - 可同时用于服务端组件（文章详情页）与客户端组件（后台预览）
 */
function reactText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(reactText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return reactText(node.props.children);
  return '';
}

function headingComponents(headings: ArticleHeading[]) {
  const queues = new Map<string, string[]>();
  for (const heading of headings) {
    const key = `${heading.level}:${heading.text}`;
    queues.set(key, [...(queues.get(key) ?? []), heading.id]);
  }

  const idFor = (level: number, children: ReactNode) => {
    const text = reactText(children).trim();
    const key = `${level}:${text}`;
    const queue = queues.get(key) ?? [];
    const id = queue.shift() ?? slugifyHeading(text);
    queues.set(key, queue);
    return id;
  };

  return {
    h1: ({ children }: { children?: ReactNode }) => (
      <h1
        id={idFor(1, children)}
        className="text-gradient mt-10 mb-4 scroll-mt-32 text-2xl font-bold tracking-tight md:text-3xl"
      >
        {children}
      </h1>
    ),
    h2: ({ children }: { children?: ReactNode }) => (
      <h2
        id={idFor(2, children)}
        className="mt-10 mb-3 flex scroll-mt-32 items-center gap-2.5 text-xl font-bold tracking-tight text-[var(--foreground)]"
      >
        <span aria-hidden className="h-4 w-[3px] rounded-full bg-[var(--primary)]" />
        {children}
      </h2>
    ),
    h3: ({ children }: { children?: ReactNode }) => (
      <h3
        id={idFor(3, children)}
        className="mt-8 mb-2.5 scroll-mt-32 text-lg font-semibold text-[var(--foreground)]"
      >
        {children}
      </h3>
    ),
    h4: ({ children }: { children?: ReactNode }) => (
      <h4
        id={idFor(4, children)}
        className="mt-6 mb-2 scroll-mt-32 font-mono text-sm font-semibold tracking-wide text-[var(--accent)]"
      >
        {children}
      </h4>
    ),
  };
}

const components: Components = {
  h5: ({ children }) => (
    <h5 className="mt-5 mb-1.5 font-mono text-xs font-semibold tracking-wider text-muted-foreground uppercase">
      {children}
    </h5>
  ),
  h6: ({ children }) => (
    <h6 className="mt-5 mb-1.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{children}</h6>
  ),
  p: ({ children }) => (
    <p className="my-4 text-[15px] leading-7 break-words text-[var(--foreground)]/85">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-4 list-disc space-y-1.5 pl-6 text-[15px] leading-7 text-[var(--foreground)]/85 marker:text-[var(--primary)]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 list-decimal space-y-1.5 pl-6 text-[15px] leading-7 text-[var(--foreground)]/85 marker:font-mono marker:text-[var(--primary)]">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="break-words [&:has(input[type='checkbox'])]:list-none [&>ol]:my-1.5 [&>ul]:my-1.5">
      {children}
    </li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-6 border-l-2 border-[var(--primary)]/40 bg-[var(--primary)]/[0.03] px-4 py-1 text-muted-foreground [&>p]:my-2">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-10 h-px border-0 bg-[var(--md-rule)]" />,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-2 transition-colors hover:text-[var(--primary)] hover:decoration-[var(--primary)]/60"
    >
      {children}
    </a>
  ),
  img: ({ src, alt }) => {
    if (!isAllowedMediaUrl(src)) {
      return (
        <span className="my-4 block rounded border border-[var(--warn)]/25 bg-[var(--warn)]/5 px-3 py-2 text-xs text-[var(--warn)]">
          外部图片已被阻止：{alt || '未允许的图片域名'}
        </span>
      );
    }
    return (
      <span className="my-6 block overflow-hidden rounded-lg border border-[var(--md-rule)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt ?? ''} className="h-auto w-full object-cover" />
      </span>
    );
  },
  pre: ({ children }) => {
    const child = Children.toArray(children).find(isValidElement);
    const className =
      child && isValidElement<{ className?: string }>(child)
        ? child.props.className ?? ''
        : '';
    const language = className.startsWith('language-')
      ? className.slice('language-'.length)
      : '';
    return <CodeBlock code={reactText(children).replace(/\n$/, '')} language={language} />;
  },
  code: ({ children, className }) => {
    const isBlock = typeof className === 'string' && className.startsWith('language-');
    if (isBlock) return <code className={className}>{children}</code>;
    return (
      <code className="rounded border border-[var(--md-rule)] bg-[var(--md-surface)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--primary)]">
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-lg border border-[var(--md-rule)]">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-[var(--md-surface)]">{children}</thead>,
  th: ({ children, style }) => (
    <th
      style={style}
      className="border-b border-[var(--md-rule)] px-3 py-2 text-left font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
    >
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="border-b border-[var(--md-rule)] px-3 py-2 align-top text-[var(--foreground)]/80">
      {children}
    </td>
  ),
  strong: ({ children }) => <strong className="font-semibold text-[var(--foreground)]">{children}</strong>,
  em: ({ children }) => <em className="text-[var(--foreground)]/90 italic">{children}</em>,
  del: ({ children }) => <del className="text-muted-foreground line-through">{children}</del>,
  input: (props) => (
    <input
      {...props}
      disabled
      className="mr-1.5 h-3 w-3 translate-y-[1px] accent-[var(--primary)]"
    />
  ),
};

export function MarkdownRenderer({ content }: { content: string }) {
  const headings = extractArticleHeadings(content, 4);
  const headingOverrides = headingComponents(headings);
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{ ...components, ...headingOverrides }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
