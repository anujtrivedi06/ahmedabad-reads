import site from '../../data/site.json' with { type: 'json' };
import { allEvents, icsStamp } from '../../lib/events.js';

export function getStaticPaths() {
  return allEvents().map((event) => ({ params: { slug: event.slug }, props: { event } }));
}

/** Calendar files need CRLF line endings and escaped commas/semicolons. */
const esc = (s = '') => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

export function GET({ props, site: siteUrl }) {
  const { event } = props;
  const url = new URL(`/events/${event.slug}`, siteUrl).href;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${site.name}//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.slug}@ahmedabadreads`,
    `DTSTAMP:${icsStamp(event.date, event.startTime)}`,
    `DTSTART:${icsStamp(event.date, event.startTime)}`,
    `DTEND:${icsStamp(event.date, event.endTime)}`,
    `SUMMARY:${esc(`${site.name} — ${event.theme}`)}`,
    `DESCRIPTION:${esc(`${event.summary}\n\nDetails: ${url}`)}`,
    `LOCATION:${esc(`${event.venue.name}, ${event.venue.area}, ${site.city}`)}`,
    `URL:${url}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(site.name)} starts in 2 hours`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return new Response(lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${event.slug}.ics"`,
    },
  });
}
