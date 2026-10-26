/**
 * Formats a duration as m:ss (or h:mm:ss). Negative values (overtime) get a leading minus.
 * Positive values round up so a countdown shows 0:00 exactly when time runs out.
 */
export function formatClock(ms: number): string {
  const negative = ms < 0;
  const abs = Math.abs(ms);
  const totalSeconds = negative ? Math.floor(abs / 1000) : Math.ceil(abs / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = String(totalSeconds % 60).padStart(2, '0');
  const body = h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  return negative && totalSeconds > 0 ? `-${body}` : body;
}

/** Formats an elapsed duration, rounding down (for statistics). */
export function formatElapsed(ms: number): string {
  return formatClock(Math.floor(Math.max(0, ms) / 1000) * 1000);
}

/** Short human label for a number of seconds: "45 s", "1 min", "2 min 30 s". */
export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return rm ? `${h} h ${rm} min` : `${h} h`;
  }
  return s ? `${m} min ${s} s` : `${m} min`;
}

/** Step size for time steppers: fine-grained for short times, coarser for long ones. */
export function timeStep(seconds: number, direction: 1 | -1): number {
  const v = direction === 1 ? seconds : seconds - 1;
  if (v < 60) return 5;
  if (v < 300) return 15;
  if (v < 1200) return 60;
  return 300;
}
