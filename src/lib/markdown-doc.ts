/**
 * Markdown 文档解析（无第三方依赖）
 *
 * 用于后台「上传 .md 文件 → 自动生成文章」的提交流程：
 * - 支持 front-matter（`---` 包裹的 key/value 块）声明 title / summary / tags
 * - 未声明时自动回退：一级标题 `# ` → 文件名
 * - 正文保留原始 markdown（去掉 front-matter 与首个一级标题），交给详情页渲染器
 */

export interface ParsedArticle {
  /** 文章标题 */
  title: string;
  /** 摘要（front-matter 优先，否则取首段纯文本截断） */
  summary: string;
  /** 逗号分隔的标签，无则空串 */
  tags: string;
  /** 去掉 front-matter 与首个一级标题后的 markdown 正文 */
  content: string;
  /** 头部一级标题（若文件内存在） */
  heading: string | null;
  /** 是否命中了 front-matter */
  hasFrontMatter: boolean;
}

interface FrontMatter {
  data: Record<string, string>;
  body: string;
  found: boolean;
}

const MAX_SUMMARY = 120;

/** 解析 `---` 包裹的 front-matter（只支持 `key: value` 与 `key: [a, b]` 两种写法） */
export function splitFrontMatter(raw: string): FrontMatter {
  const text = raw.replace(/\r\n/g, "\n");
  if (!text.startsWith("---")) {
    return { data: {}, body: text, found: false };
  }

  const lines = text.split("\n");
  const endIndex = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (endIndex === -1) {
    return { data: {}, body: text, found: false };
  }

  const data: Record<string, string> = {};
  for (const line of lines.slice(1, endIndex)) {
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2]
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/^\[|\]$/g, "")
      .replace(/\s*,\s*/g, ", ");
    if (value) data[key] = value;
  }

  return { data, body: lines.slice(endIndex + 1).join("\n"), found: true };
}

/** 从 markdown 正文里挑出第一个非标题、非代码、非引用的段落作为摘要 */
function pickFirstParagraph(body: string): string {
  const lines = body.split("\n");
  let inCode = false;
  const buffer: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (line === "" || line.startsWith("#") || line.startsWith(">")) {
      if (buffer.length > 0) break;
      continue;
    }
    if (/^\s*([-*+]|\d+\.)\s+/.test(raw)) {
      if (buffer.length > 0) break;
      continue;
    }
    buffer.push(line);
  }

  const text = buffer
    .join("")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .trim();

  if (text.length <= MAX_SUMMARY) return text;
  return `${text.slice(0, MAX_SUMMARY)}…`;
}

/**
 * 解析 markdown 文档为文章字段
 * @param raw 文件原文
 * @param fileName 文件名（用于标题兜底，含或不含扩展名均可）
 */
export function parseMarkdownArticle(raw: string, fileName: string): ParsedArticle {
  const { data, body, found } = splitFrontMatter(raw);

  const headingMatch = /^[ \t]*#[ \t]+(.+)$/m.exec(body);
  const heading = headingMatch ? headingMatch[1].trim() : null;

  const fallbackTitle = fileName.replace(/\.(md|markdown)$/i, "").trim();
  const title = data.title || heading || fallbackTitle || "未命名文章";

  // 正文去掉首个一级标题行，避免详情页重复标题
  let content = body;
  if (headingMatch && headingMatch.index >= 0) {
    const before = body.slice(0, headingMatch.index);
    const after = body.slice(headingMatch.index + headingMatch[0].length);
    content = `${before}${after}`;
  }
  content = content.replace(/^\s*\n/, "").trim();

  const summary = data.summary || data.description || pickFirstParagraph(content);
  const tags = data.tags || data.tag || "";

  return { title, summary, tags, content, heading, hasFrontMatter: found };
}

/** 统计行数与字符数，用于提交信息展示 */
export function describeDocument(raw: string): { lines: number; chars: number } {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (normalized.trim() === "") return { lines: 0, chars: 0 };
  return { lines: normalized.split("\n").length, chars: normalized.length };
}
