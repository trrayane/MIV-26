const escape = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');

/** The format allows 75 bytes per line; the rest goes on lines starting with a space. */
function wrap(line) {
  const lines = [''];
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 73) {
      lines.push(' ');
      bytes = 0;
    }
    lines[lines.length - 1] += char;
    bytes += size;
  }
  return lines.join('\r\n');
}

const compact = (date) => date.toISOString().slice(0, 10).replaceAll('-', '');

/** "2027-01-18 Title" entries, or null when one of them is not that. */
export function readEvents(value) {
  const list = [value ?? []].flat().slice(0, 50);
  const events = list.map((entry) => {
    const [, day, title] = String(entry).match(/^(\d{4}-\d{2}-\d{2}) (.{1,200})$/) ?? [];
    const start = new Date(`${day}T00:00:00Z`);
    return Number.isNaN(start.getTime()) ? null : { start, title };
  });
  return events.length && events.every(Boolean) ? events : null;
}

/** All-day events, each with a reminder at 6 pm the day before. */
export function toCalendar(events) {
  const stamp = `${compact(new Date())}T000000Z`;
  const lines = events.flatMap(({ start, title }) => [
    'BEGIN:VEVENT',
    `UID:${compact(start)}-${Buffer.from(title).toString('hex').slice(0, 60)}@miv-hub`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(start)}`,
    `DTEND;VALUE=DATE:${compact(new Date(start.getTime() + 86_400_000))}`,
    `SUMMARY:${escape(title)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(title)}`,
    'TRIGGER:-PT6H',
    'END:VALARM',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MIV Hub//FR', ...lines, 'END:VCALENDAR', ''].map(wrap).join('\r\n');
}
