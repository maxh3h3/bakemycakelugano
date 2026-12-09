// Delivery dates for the business order page, all in Lugano time as
// YYYY-MM-DD strings. No server imports: the page uses these in the browser too.

const CUTOFF_HOUR = 16; // from 16:00 the earliest date moves one day
const MAX_DAYS_AHEAD = 90;

function luganoNow(now: Date): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function luganoToday(now = new Date()): string {
  return luganoNow(now).date;
}

/** No deliveries on Saturday or Sunday. */
export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Before 16:00 the earliest delivery is tomorrow; from 16:00, the day after.
 * A weekend earliest date moves to Monday.
 */
export function deliveryWindow(now = new Date()): { earliest: string; latest: string } {
  const { date, hour } = luganoNow(now);
  let earliest = addDays(date, hour < CUTOFF_HOUR ? 1 : 2);
  while (isWeekend(earliest)) earliest = addDays(earliest, 1);
  return { earliest, latest: addDays(date, MAX_DAYS_AHEAD) };
}
