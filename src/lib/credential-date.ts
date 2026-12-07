export type CredentialDateResult =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

function validDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || year < 1000 || year > 9999) return false;
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  if (!Number.isInteger(day) || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toIsoDate(year: number, month: number, day: number): CredentialDateResult {
  if (!validDate(year, month, day)) {
    return { ok: false, error: '日期无效，请检查年月日' };
  }
  return {
    ok: true,
    value: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

/**
 * PostgreSQL `date` columns reject empty strings and require a full calendar
 * date. Accept the formats previously shown in the UI and normalize them.
 */
export function normalizeCredentialDate(value: unknown): CredentialDateResult {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== 'string') {
    return { ok: false, error: '日期格式无效' };
  }

  const input = value.trim();
  if (!input) return { ok: true, value: null };

  const numeric = input.match(/^(\d{4})(?:[-/.](\d{1,2}))?(?:[-/.](\d{1,2}))?$/);
  if (numeric) {
    return toIsoDate(
      Number(numeric[1]),
      Number(numeric[2] ?? 1),
      Number(numeric[3] ?? 1)
    );
  }

  const chinese = input.match(/^(\d{4})年(?:(\d{1,2})月)?(?:(\d{1,2})日)?$/);
  if (chinese) {
    return toIsoDate(
      Number(chinese[1]),
      Number(chinese[2] ?? 1),
      Number(chinese[3] ?? 1)
    );
  }

  return { ok: false, error: '日期格式应为 YYYY-MM-DD、YYYY.MM 或 YYYY' };
}
