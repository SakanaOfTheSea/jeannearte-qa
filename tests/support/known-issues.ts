/**
 * Accessibility findings that are reported and not yet fixed.
 *
 * A rule listed here is switched off for that one page (and theme), and the test notes it
 * in the report. This keeps the nightly run green for everything else, so a NEW violation
 * is noticed the night it appears, while the known one stays visible here and in its bug
 * report instead of being forgotten. When a fix goes live, delete the line: the test then
 * guards the fix.
 */
export type KnownIssue = {
  path: string;
  /** axe rule id, e.g. "color-contrast" */
  rule: string;
  /** Only in this theme; both when left out. */
  theme?: 'light' | 'dark';
  /** The bug report that describes it. */
  report: string;
};

export const KNOWN_ISSUES: KnownIssue[] = [];
