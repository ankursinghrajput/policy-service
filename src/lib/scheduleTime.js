const { DateTime, IANAZone } = require('luxon');
const httpError = require('./httpError');

const DAY_FORMATS = ['yyyy-MM-dd', 'dd-MM-yyyy', 'dd/MM/yyyy'];
const TIME_FORMATS = ['H:mm', 'H:mm:ss', 'h:mm a', 'h:mm:ss a'];
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function parseAny(value, formats, zone) {
  for (const format of formats) {
    const dt = DateTime.fromFormat(value, format, { zone });
    if (dt.isValid) return dt;
  }
  return null;
}

// day:  a date (2026-12-31, 31-12-2026, 31/12/2026) or a weekday name (the next one)
// time: 24h (18:30, 18:30:15) or 12h (6:30 PM)
function resolveRunAt({ day, time, timezone }, now = DateTime.now()) {
  if (!IANAZone.isValidZone(timezone)) throw httpError(400, `Unknown timezone "${timezone}"`);

  const clock = parseAny(String(time).trim().replace(/\s+/g, ' '), TIME_FORMATS, timezone);
  if (!clock) throw httpError(400, 'time must look like "18:30", "18:30:00" or "6:30 PM"');
  const at = { hour: clock.hour, minute: clock.minute, second: clock.second, millisecond: 0 };

  const dayText = String(day).trim().toLowerCase();
  const weekday = WEEKDAYS.findIndex((name) => name === dayText || name.slice(0, 3) === dayText) + 1;
  const today = now.setZone(timezone);

  if (weekday) {
    let runAt = today.plus({ days: (weekday - today.weekday + 7) % 7 }).set(at);
    if (runAt <= today) runAt = runAt.plus({ weeks: 1 });
    return runAt.toJSDate();
  }

  const date = parseAny(dayText, DAY_FORMATS, timezone);
  if (!date) throw httpError(400, 'day must be a date like "2026-12-31" or a weekday name');

  const runAt = date.set(at);
  if (runAt <= today) throw httpError(400, `${runAt.toFormat('yyyy-MM-dd HH:mm:ss')} (${timezone}) is already in the past`);
  return runAt.toJSDate();
}

module.exports = { resolveRunAt };
