// Dates, the typed schedule and country names. Run: npm test
import assert from 'assert/strict';
import { spawnSync } from 'child_process';
import { parseSchedule, isDay } from '../public/days.js';
import { midnight, todayIn, zoneFor } from '../public/zones.js';
import { findCountry, matches, COUNTRIES } from '../public/countries.js';

// "n days to go", on a clock set to a moment in a zone. Includes the days the clocks change.
const days = (tz, at, d) => +spawnSync(process.execPath, ['--input-type=module', '-e', `const R = Date, t = R.parse('${at}'); globalThis.Date = class extends R { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } }; const { daysTo } = await import('${new URL('../public/days.js', import.meta.url)}'); console.log(daysTo('${d}'));`], { env: { ...process.env, TZ: tz } }).stdout.toString();
assert.equal(days('America/New_York', '2026-10-31T12:00-04:00', '2026-11-02'), 2); assert.equal(days('Europe/London', '2026-10-24T12:00+01:00', '2026-10-26'), 2); assert.equal(days('America/New_York', '2027-03-13T23:30-05:00', '2027-03-15'), 2); assert.equal(days('Asia/Qatar', '2026-12-15T00:10+03:00', '2026-12-16'), 1); assert.equal(days('Asia/Qatar', '2026-12-16T23:50+03:00', '2026-12-16'), 0);

// today's date is the one where the MUN is, not the one in London
const real = Date.now, on = (iso, zone) => { Date.now = () => Date.parse(iso); try { return todayIn(zone); } finally { Date.now = real; } };
assert.equal(on('2026-12-15T18:30-08:00', 'America/Los_Angeles'), '2026-12-15'); assert.equal(on('2026-12-16T01:30+03:00', 'Asia/Qatar'), '2026-12-16'); assert.equal(zoneFor('us', 'America/Los_Angeles'), 'America/Los_Angeles'); assert.equal(zoneFor('us', 'Asia/Qatar').startsWith('America/'), true); assert.equal(new Date(midnight('2027-01-30', 'Asia/Qatar')).toISOString(), '2027-01-29T21:00:00.000Z');

// what starts a new day in a schedule, and what does not
for (const l of ['Day 1', 'day 2:', 'Day 3 - Finals', 'Day two', 'Friday', 'Fri', 'Thurs.', 'Friday 5 March', 'Fri, 5 Mar 2027', 'Saturday the 6th of March', 'Sunday March 7', 'Monday 8/3', 'Tuesday 9/3/2027:']) assert.ok(isDay(l), l);
for (const l of ['Sunset dinner at the Corniche', 'Friendly football match', 'Monitor training', 'Friday prayers', 'Daycare opens', 'Day trip to Souq Waqif', 'Saturday and Sunday clothes', 'Wedding hall closed', 'Sunday best dress code', 'Thursday’s group photo']) assert.ok(!isDay(l), l);
const s = parseSchedule('Day 1\n08:00 Registration\nSunset dinner at the Corniche\nFriendly football match\nMonitor training\n14:00 Debate\nDay 2\n09:00 Awards', '2027-01-29');
assert.equal(s.length, 2); assert.deepEqual(s[0].items.map(x => x.t), ['Registration', 'Debate']); assert.equal(s[0].date.getDate(), 29); assert.equal(s[1].date.getDate(), 30); assert.match(s[0].items[0].note, /Sunset.*Friendly.*Monitor/);

// State of Palestine is found the ways people look for it, with its flag
assert.equal(findCountry('Palestine')[0], 'ps'); assert.equal(findCountry('state of palestine')[1], 'State of Palestine'); assert.ok(matches('ps', 'State of Palestine', 'pales') && matches('ps', 'State of Palestine', 'State')); const at = COUNTRIES.findIndex(c => c[0] === 'ps'); assert.deepEqual([COUNTRIES[at - 1][0], COUNTRIES[at + 1][0]], ['pw', 'pa']); assert.equal(COUNTRIES.filter(c => c[0] === 'ps').length, 1);
assert.equal(findCountry('UK')[0], 'gb'); assert.equal(findCountry('Red Cross'), null);
console.log('Dates, schedules and countries: all passed.');
