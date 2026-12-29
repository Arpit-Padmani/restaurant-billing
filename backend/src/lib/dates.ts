/** Business days run on India time (IST, UTC+5:30, no DST). */
const IST_MS = 5.5 * 3600 * 1000;
export const istDay = (d: Date = new Date()) => new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);
/** [start, end) instants for the IST dates from..to inclusive. */
export function istRange(from: string, to: string) {
  const start = new Date(Date.parse(`${from}T00:00:00.000Z`) - IST_MS);
  const end = new Date(Date.parse(`${to}T00:00:00.000Z`) - IST_MS + 86400000);
  return { start, end };
}
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
