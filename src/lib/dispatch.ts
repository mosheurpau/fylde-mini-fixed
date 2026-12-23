/**
 * PART 2 - implement this.
 *
 * Return the UK calendar date ("YYYY-MM-DD") on which an order that our
 * prescriber approved at `approvedAt` will be dispatched by the pharmacy.
 *
 * Rules:
 *  - The pharmacy dispatches Monday to Friday only.
 *  - Orders approved BEFORE 12:00 (midday) UK time on a dispatch day go out
 *    the same day. At 12:00 or later, they go out on the next dispatch day.
 *  - `closures` lists extra closed dates ("YYYY-MM-DD", UK dates), e.g. bank
 *    holidays and Christmas. A closed date is never a dispatch day.
 *  - "UK time" means Europe/London, so remember GMT in winter and BST
 *    (GMT+1) in summer. The server itself runs in UTC.
 *
 * You may not add new npm dependencies for this part.
 */
export function nextDispatchDate(
  approvedAt: Date,
  closures: string[] = [],
): string {
  const uk = Object.fromEntries(
    ukClock.formatToParts(approvedAt).map((p) => [p.type, p.value]),
  );
  // Midnight UTC stands for the UK calendar date, so adding a day is always
  // exactly 24 hours and clock changes can't affect it.
  const day = new Date(`${uk.year}-${uk.month}-${uk.day}T00:00:00Z`);
  if (Number(uk.hour) >= CUTOFF_HOUR) addDay(day);

  const closed = new Set(closures);
  while (isWeekend(day) || closed.has(isoDate(day))) addDay(day);
  return isoDate(day);
}

const CUTOFF_HOUR = 12;
const ukClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
const addDay = (d: Date) => d.setUTCDate(d.getUTCDate() + 1);
const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
