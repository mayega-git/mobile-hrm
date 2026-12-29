function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatIso(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function addUtcDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

/** Cameroon statutory fixed and Christian holidays for a given calendar year (YYYY-MM-DD). */
export function holidaysCmForYear(year: number): Set<string> {
  const easter = easterSunday(year);
  return new Set<string>([
    `${year}-01-01`,
    `${year}-02-11`,
    `${year}-05-01`,
    `${year}-05-20`,
    `${year}-08-15`,
    `${year}-10-01`,
    `${year}-12-25`,
    formatIso(addUtcDays(easter, -2)),
    formatIso(addUtcDays(easter, 1)),
    formatIso(addUtcDays(easter, 39)),
  ]);
}

/**
 * Count Cameroon working days ("jours ouvrables", Mon-Sat excluding Sunday and public holidays)
 * between two ISO date strings (inclusive).
 */
export function workingDaysBetween(startIso: string, endIso: string): number {
  if (!startIso || !endIso) return 0;
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;

  const holidayCache = new Map<number, Set<string>>();
  const holidaysFor = (year: number): Set<string> => {
    const cached = holidayCache.get(year);
    if (cached) return cached;
    const computed = holidaysCmForYear(year);
    holidayCache.set(year, computed);
    return computed;
  };

  let count = 0;
  const cursor = new Date(start.getTime());
  while (cursor <= end) {
    const day = cursor.getUTCDay();
    const iso = formatIso(cursor);
    if (day !== 0 && !holidaysFor(cursor.getUTCFullYear()).has(iso)) {
      count += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

export function isHolidayCm(iso: string): boolean {
  const year = Number(iso.slice(0, 4));
  if (Number.isNaN(year)) return false;
  return holidaysCmForYear(year).has(iso);
}
