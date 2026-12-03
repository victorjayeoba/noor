// Real from day one — docs/trd.md §11. Everything else in M0 is a stub, but the
// countdown in onboarding is the product's whole pitch, so it has to be true.
// Self-check: `pnpm check` from the repo root.

const MON = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const CALENDAR_DAY = new RegExp(
  [
    `\\b\\d{4}-\\d{2}-\\d{2}\\b`,
    `\\b\\d{1,2}[/.-]\\d{1,2}\\b`,
    `\\b${MON}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}`,
    `\\b(?:end|close|beginning|start|mid(?:dle)?)\\s+of\\s+${MON}`,
  ].join("|")
);
const RELATIVE_DAY =
  /\b(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|today|tonight|tomorrow|midnight|in\s+\d{1,3}\s+(?:day|week|month)s?)\b/;
const DEADLINE_WORD =
  /\b(?:clos(?:e|es|ed|ing)|due|deadline|ends?|ending|until|till|by|before|last day|expir(?:e|es|y)|submit|register|apply)\b/;

/**
 * Rule 9's last line of defence: does a deadline's source phrase actually state
 * one? A calendar day does on its own: "applications close 3 November", "due
 * 30/09", "November 1st". A relative day only with a deadline word: "closes this
 * Friday" yes, "come through Saturday" no, because an invitation is not a
 * deadline. A month or a year alone never does: "open in March", "2027".
 * Checked in code, because the prompt already forbids these and a model still
 * dated them (2026-10-25, and the reading eval on 2026-12-03).
 */
export function statesADate(phrase: string | null | undefined): boolean {
  if (!phrase) return false;
  const p = phrase.toLowerCase();
  return CALENDAR_DAY.test(p) || (RELATIVE_DAY.test(p) && DEADLINE_WORD.test(p));
}

export type ParsedDate = {
  date: Date;
  /** the exact phrase the date came from — the highlighter sweeps this */
  label: string;
};

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

// Every month as full name, 4-letter and 3-letter prefix, longest first so
// "sept" wins over "sep" — an alternation matches left to right, so a shorter
// variant listed first would strand the trailing letter and kill the match.
// Trailing "." is optional: "sept. 30".
const MONTH_RE = MONTHS.flatMap((m) =>
  [...new Set([m, m.slice(0, 4), m.slice(0, 3)])].sort((a, b) => b.length - a.length)
).join("|");
const DAY_RE = WEEKDAYS.join("|");

const midnight = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

const monthIndex = (word: string) =>
  MONTHS.findIndex((m) => m.startsWith(word.slice(0, 3).toLowerCase()));

/** Undated month/day phrases mean the *next* one — a passed date rolls forward. */
function resolveYear(month: number, day: number, now: Date): Date {
  const thisYear = new Date(now.getFullYear(), month, day);
  return thisYear < midnight(now)
    ? new Date(now.getFullYear() + 1, month, day)
    : thisYear;
}

export function parseDate(text: string, now = new Date()): ParsedDate | null {
  const s = text.toLowerCase();
  const today = midnight(now);

  const hit = (m: RegExpMatchArray | null, date: Date | null): ParsedDate | null =>
    m && date && !Number.isNaN(date.getTime()) ? { date, label: m[0].trim() } : null;

  // Ordered most specific first — "end of september" must beat "september".
  const rules: (() => ParsedDate | null)[] = [
    // 2027-09-30
    () => {
      const m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
      return hit(m, m ? new Date(+m[1], +m[2] - 1, +m[3]) : null);
    },

    // end / start / middle of september
    () => {
      const m = s.match(
        new RegExp(`\\b(end|close|beginning|start|mid(?:dle)?)\\s+of\\s+(${MONTH_RE})\\b`)
      );
      if (!m) return null;
      const mi = monthIndex(m[2]);
      const kind = m[1];
      const year =
        new Date(now.getFullYear(), mi, 1) < new Date(now.getFullYear(), now.getMonth(), 1)
          ? now.getFullYear() + 1
          : now.getFullYear();
      const day =
        kind === "end" || kind === "close"
          ? new Date(year, mi + 1, 0).getDate() // last day of that month
          : kind.startsWith("mid")
            ? 15
            : 1;
      return hit(m, new Date(year, mi, day));
    },

    // september 30 / sept 30th
    () => {
      const m = s.match(new RegExp(`\\b(${MONTH_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
      return hit(m, m ? resolveYear(monthIndex(m[1]), +m[2], now) : null);
    },

    // 30 september / 30th of september
    () => {
      const m = s.match(
        new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})\\b`)
      );
      return hit(m, m ? resolveYear(monthIndex(m[2]), +m[1], now) : null);
    },

    // 30/09 or 30/09/2027 — day first, which is the convention outside the US
    () => {
      const m = s.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/);
      if (!m) return null;
      const day = +m[1];
      const mon = +m[2] - 1;
      if (day > 31 || mon > 11) return null;
      if (m[3]) {
        const y = +m[3];
        return hit(m, new Date(y < 100 ? 2000 + y : y, mon, day));
      }
      return hit(m, resolveYear(mon, day, now));
    },

    // tomorrow / today / tonight
    () => {
      const m = s.match(/\b(today|tonight|tomorrow)\b/);
      if (!m) return null;
      const d = new Date(today);
      if (m[1] === "tomorrow") d.setDate(d.getDate() + 1);
      return hit(m, d);
    },

    // next friday / this friday / on friday
    () => {
      const m = s.match(new RegExp(`\\b(?:(next|this)\\s+)?(${DAY_RE})\\b`));
      if (!m) return null;
      const target = WEEKDAYS.indexOf(m[2]);
      const d = new Date(today);
      let delta = (target - d.getDay() + 7) % 7;
      if (delta === 0) delta = 7; // "friday" on a Friday means the next one
      if (m[1] === "next" && delta < 7) delta += 7;
      d.setDate(d.getDate() + delta);
      return hit(m, d);
    },

    // in 3 weeks
    () => {
      const m = s.match(/\bin\s+(\d{1,3})\s+(day|week|month)s?\b/);
      if (!m) return null;
      const n = +m[1];
      const d = new Date(today);
      if (m[2] === "day") d.setDate(d.getDate() + n);
      if (m[2] === "week") d.setDate(d.getDate() + n * 7);
      if (m[2] === "month") d.setMonth(d.getMonth() + n);
      return hit(m, d);
    },
  ];

  for (const rule of rules) {
    const found = rule();
    if (found) return found;
  }
  return null;
}

/** Whole calendar days from today. Counts dates, not elapsed hours, so a DST
 *  boundary can never make "7 days" render as 6. */
export function daysUntil(date: Date, now = new Date()): number {
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((b - a) / 86_400_000);
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}
