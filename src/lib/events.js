import eventsData from '../data/events.json' with { type: 'json' };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const IST_OFFSET_MIN = 5 * 60 + 30;

/** Today's date in Ahmedabad as YYYY-MM-DD, whatever timezone the build runs in. */
export function todayISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

/** Parse YYYY-MM-DD into a UTC-anchored Date so formatting never shifts a day. */
function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(iso) {
  const dt = parseISO(iso);
  return `${DAYS[dt.getUTCDay()]}, ${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

export function formatDateShort(iso) {
  const dt = parseISO(iso);
  return `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()].slice(0, 3)} ${dt.getUTCFullYear()}`;
}

export function formatTime(hhmm) {
  const [h, mi] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(mi).padStart(2, '0')} ${suffix}`;
}

/** "4:00 – 6:30 PM" when both share a meridiem, else "11:00 AM – 1:00 PM". */
export function formatTimeRange(start, end) {
  const a = formatTime(start);
  const b = formatTime(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`;
}

export function daysUntil(iso) {
  const target = parseISO(iso).getTime();
  const today = parseISO(todayISO()).getTime();
  return Math.round((target - today) / 86400000);
}

/** Human countdown used in the hero badge. */
export function relativeDay(iso) {
  const n = daysUntil(iso);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n > 1 && n <= 7) return `In ${n} days`;
  return formatDateShort(iso);
}

/** ICS timestamps are UTC; our times are IST wall-clock, so shift by -5:30. */
export function icsStamp(dateISO, hhmm) {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, h, mi) - IST_OFFSET_MIN * 60000);
  const p = (n) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${p(dt.getUTCMonth() + 1)}${p(dt.getUTCDate())}` +
    `T${p(dt.getUTCHours())}${p(dt.getUTCMinutes())}00Z`;
}

/** ISO 8601 with IST offset — what schema.org Event wants. */
export function schemaDateTime(dateISO, hhmm) {
  return `${dateISO}T${hhmm}:00+05:30`;
}

export const allEvents = () =>
  [...eventsData].sort((a, b) => b.date.localeCompare(a.date));

export const upcomingEvents = () => {
  const t = todayISO();
  return eventsData.filter((e) => e.date >= t).sort((a, b) => a.date.localeCompare(b.date));
};

export const pastEvents = () => {
  const t = todayISO();
  return eventsData.filter((e) => e.date < t).sort((a, b) => b.date.localeCompare(a.date));
};

export const nextEvent = () => upcomingEvents()[0] ?? null;

export const isPast = (e) => e.date < todayISO();

export const getEvent = (slug) => eventsData.find((e) => e.slug === slug) ?? null;

/** Rough running total for the "so far" strip on the homepage. */
export function clubStats() {
  const past = pastEvents();
  const attendance = past.reduce((sum, e) => sum + (e.attendance ?? 0), 0);
  const books = past.reduce((sum, e) => sum + (e.booksDiscussed?.length ?? 0), 0);
  return { sessions: past.length, attendance, books };
}

/** "Nov 2026" — used by the archive timeline rail. */
export function monthYear(iso) {
  const dt = parseISO(iso);
  return `${MONTHS[dt.getUTCMonth()].slice(0, 3)} ${dt.getUTCFullYear()}`;
}
