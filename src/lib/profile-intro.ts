/**
 * 「关于我」自我介绍（PROFILE 段落）
 *
 * 单例内容：整站只有一段自我介绍，后台只能编辑/清空它的内容，
 * 不存在「新增第二条」的概念（数据表 profile_intro 上用 check 约束锁死单行）。
 *
 * 轻量排版规则（不引入 Markdown 渲染器）：
 * - 空行分段，每个段落渲染为一个 <p>
 * - `**文字**` 渲染为加粗主文字色（用于强调关键词）
 * - 单词 `Banana` 自动识别为品牌词，渲染为主色等宽字体
 */

export const DEFAULT_PROFILE_INTRO = `我是 **Banana**，计算机应用技术专业出身，做技术与创意交叉的事：一边是工程侧的 **PLC 调试、设备联调、数据处理**，一边是内容侧的 **视频剪辑、视觉包装、素材设计**。

习惯用数据复盘把经验沉淀成方法：做完一件事不算完，能讲清"为什么这么做、下次怎么做得更好"才算完。相对的是过去的自己，不是别人的位置。`;

/** 内容长度上限（字符数） */
export const MAX_INTRO_LENGTH = 3000;

export interface IntroToken {
  text: string;
  /** 由 **文字** 标记出来的强调片段 */
  bold: boolean;
  /** 品牌词 Banana */
  brand: boolean;
}

/** 按空行切分段落，忽略空段 */
export function splitIntroParagraphs(content: string): string[] {
  return content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function tokenizePlain(text: string, bold: boolean): IntroToken[] {
  return text
    .split(/(Banana)/g)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, bold, brand: part === 'Banana' }));
}

/** 把一行文字切成「普通 / 加粗 / 品牌词」三种 token，供前台与后台预览共用 */
export function tokenizeIntroLine(line: string): IntroToken[] {
  const tokens: IntroToken[] = [];
  const boldPattern = /\*\*([^*]+)\*\*/g;
  let cursor = 0;
  let match: RegExpExecArray | null = boldPattern.exec(line);

  while (match) {
    if (match.index > cursor) {
      tokens.push(...tokenizePlain(line.slice(cursor, match.index), false));
    }
    tokens.push(...tokenizePlain(match[1], true));
    cursor = match.index + match[0].length;
    match = boldPattern.exec(line);
  }

  if (cursor < line.length) {
    tokens.push(...tokenizePlain(line.slice(cursor), false));
  }

  return tokens;
}
