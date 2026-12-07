/**
 * 行级 diff（LCS），用于后台文章提交前的变更对比。
 * 不引入第三方依赖；对比行数超过阈值时降级为「整段删除 + 整段新增」，避免 DP 内存爆炸。
 */

export type DiffLineType = "add" | "del" | "ctx";

export interface DiffLine {
  type: DiffLineType;
  text: string;
  /** 旧文件行号（新增行为 null） */
  oldNo: number | null;
  /** 新文件行号（删除行为 null） */
  newNo: number | null;
}

export interface DiffStat {
  added: number;
  removed: number;
}

const MAX_LCS_LINES = 1500;

function toLines(text: string): string[] {
  if (text === "") return [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  // 末尾换行产生的空串不参与对比
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/**
 * 对比两段文本，返回按顺序排列的差异行
 * @param base 旧内容（新建文章时传空串，结果即全部为新增）
 * @param next 新内容
 */
export function diffLines(base: string, next: string): DiffLine[] {
  const oldLines = toLines(base);
  const newLines = toLines(next);

  if (oldLines.length === 0) {
    return newLines.map((text, index) => ({
      type: "add" as const,
      text,
      oldNo: null,
      newNo: index + 1,
    }));
  }

  if (oldLines.length + newLines.length > MAX_LCS_LINES * 2) {
    return [
      ...oldLines.map((text, index) => ({
        type: "del" as const,
        text,
        oldNo: index + 1,
        newNo: null,
      })),
      ...newLines.map((text, index) => ({
        type: "add" as const,
        text,
        oldNo: null,
        newNo: index + 1,
      })),
    ];
  }

  // LCS 动态规划表
  const rows = oldLines.length;
  const cols = newLines.length;
  const table: Uint32Array[] = Array.from({ length: rows + 1 }, () => new Uint32Array(cols + 1));

  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      table[i][j] =
        oldLines[i] === newLines[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;

  while (i < rows && j < cols) {
    if (oldLines[i] === newLines[j]) {
      result.push({ type: "ctx", text: oldLines[i], oldNo: i + 1, newNo: j + 1 });
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      result.push({ type: "del", text: oldLines[i], oldNo: i + 1, newNo: null });
      i += 1;
    } else {
      result.push({ type: "add", text: newLines[j], oldNo: null, newNo: j + 1 });
      j += 1;
    }
  }

  while (i < rows) {
    result.push({ type: "del", text: oldLines[i], oldNo: i + 1, newNo: null });
    i += 1;
  }

  while (j < cols) {
    result.push({ type: "add", text: newLines[j], oldNo: null, newNo: j + 1 });
    j += 1;
  }

  return result;
}

/** 统计新增 / 删除行数 */
export function diffStat(lines: DiffLine[]): DiffStat {
  return lines.reduce<DiffStat>(
    (acc, line) => {
      if (line.type === "add") acc.added += 1;
      if (line.type === "del") acc.removed += 1;
      return acc;
    },
    { added: 0, removed: 0 }
  );
}
