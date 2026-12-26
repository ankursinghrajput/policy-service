const test = require('node:test');
const assert = require('node:assert/strict');
const { DateTime } = require('luxon');
const { resolveRunAt } = require('../src/lib/scheduleTime');

const IST = 'Asia/Kolkata';
// a Thursday
const now = DateTime.fromISO('2026-12-24T14:00:00', { zone: IST });
const run = (day, time, timezone = IST) => resolveRunAt({ day, time, timezone }, now).toISOString();

test('date + 24h time, in the given timezone', () => {
  assert.equal(run('2026-12-25', '09:30'), '2026-12-25T04:00:00.000Z');
  assert.equal(run('25-12-2026', '09:30:15'), '2026-12-25T04:00:15.000Z');
  assert.equal(run('25/12/2026', '9:30', 'UTC'), '2026-12-25T09:30:00.000Z');
});

test('12h time', () => {
  assert.equal(run('2026-12-25', '6:30 PM'), '2026-12-25T13:00:00.000Z');
  assert.equal(run('2026-12-25', '12:05 am'), '2026-12-24T18:35:00.000Z');
});

test('weekday means the next time that day comes round', () => {
  assert.equal(run('Friday', '10:00'), '2026-12-25T04:30:00.000Z');
  assert.equal(run('thu', '18:00'), '2026-12-24T12:30:00.000Z'); // later today
  assert.equal(run('Thursday', '09:00'), '2026-12-31T03:30:00.000Z'); // already gone today
});

test('rejects the past and junk input', () => {
  assert.throws(() => run('2026-12-24', '13:59'), { status: 400, message: /past/ });
  assert.throws(() => run('tomorrow', '10:00'), { status: 400 });
  assert.throws(() => run('2026-12-25', '25:00'), { status: 400 });
  assert.throws(() => run('2026-12-25', '10:00', 'Mars/Base'), { status: 400, message: /timezone/ });
});
