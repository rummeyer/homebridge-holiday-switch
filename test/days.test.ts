/** Which day is of which kind. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { Calendar, KINDS } from '../src/days.ts';
import type { DayType } from '../src/days.ts';

const calendar = new Calendar({ place: { country: 'DE', state: 'BW' }, extraDays: ['12-24'], weekend: [0, 6] });
const kinds = (year: number, month: number, day: number, of = calendar) => KINDS.filter((kind) => of.is(kind, new Date(year, month - 1, day, 23, 30)));

test('a workday, a weekend, a holiday', () => {
  assert.deepEqual(kinds(2027, 1, 13), ['noHoliday', 'workday', 'beforeWorkday']);
  assert.deepEqual(kinds(2027, 1, 9), ['noHoliday', 'weekend', 'dayOff', 'beforeDayOff']);
  assert.deepEqual(kinds(2027, 1, 6), ['holiday', 'dayOff', 'beforeWorkday'], 'Epiphany, a Wednesday');
  assert.deepEqual(kinds(2026, 12, 26), ['holiday', 'weekend', 'dayOff', 'beforeDayOff'], 'both');
});

test('the evening before a day off, and before a workday', () => {
  assert.deepEqual(kinds(2027, 1, 5), ['noHoliday', 'workday', 'beforeDayOff'], 'before Epiphany');
  assert.deepEqual(kinds(2027, 1, 10), ['noHoliday', 'weekend', 'dayOff', 'beforeWorkday'], 'a Sunday');
  assert.deepEqual(kinds(2027, 12, 31), ['noHoliday', 'workday', 'beforeDayOff'], 'into the next year');
});

test('a bridge day is one workday between days off', () => {
  assert.ok(kinds(2027, 5, 7).includes('bridgeDay'), 'the Friday after Ascension Day');
  assert.ok(kinds(2027, 5, 28).includes('bridgeDay'), 'and after Corpus Christi');
  assert.ok(!kinds(2027, 1, 7).includes('bridgeDay'), 'a Thursday with a Friday after it is none');
});

test('an extra day is a holiday, and another weekend counts', () => {
  assert.ok(kinds(2027, 12, 24).includes('holiday'));
  const friday = new Calendar({ place: {}, extraDays: [], weekend: [5, 6] });
  assert.deepEqual(kinds(2027, 1, 15, friday), ['noHoliday', 'weekend', 'dayOff', 'beforeDayOff']);
  assert.deepEqual(kinds(2027, 1, 17, friday), ['noHoliday', 'workday', 'beforeWorkday']);
});

test('the next day of a kind, today included, or none', () => {
  const today = new Date(2027, 0, 13, 8);
  assert.equal(calendar.next({ days: 'workday', before: false }, today), '2027-01-13');
  assert.equal(calendar.next({ days: 'weekend', before: false }, today), '2027-01-16');
  assert.equal(calendar.next({ days: 'holiday', before: false }, today), '2027-03-26');
  assert.equal(calendar.next({ days: 'bridgeDay', before: false }, today), '2027-05-07');
  assert.equal(new Calendar({ place: {}, extraDays: [], weekend: [] }).next({ days: 'dayOff', before: false }, today), undefined);
});

test('every day is of one type, a holiday at the weekend a holiday', () => {
  const type = (year: number, month: number, day: number) => calendar.typeOf(new Date(year, month - 1, day, 12));
  assert.deepEqual([type(2027, 1, 13), type(2027, 5, 7), type(2027, 1, 9), type(2027, 1, 6), type(2026, 12, 26)],
    ['workday', 'bridgeDay', 'weekend', 'holiday', 'holiday']);
});

test('a switch for some types, on the day or the day before', () => {
  const on = (days: DayType[], before: boolean, day: number) => calendar.matches({ days, before }, new Date(2027, 4, day, 12));
  // Ascension Day is Thursday the 6th.
  assert.deepEqual([5, 6, 7, 8, 10].map((day) => on(['bridgeDay', 'holiday'], false, day)), [false, true, true, false, false]);
  assert.deepEqual([4, 5, 6, 7, 10].map((day) => on(['workday'], false, day)), [true, true, false, false, true], 'not on the bridge day');
  assert.deepEqual([4, 5, 6, 7].map((day) => on(['holiday', 'bridgeDay'], true, day)), [false, true, true, false]);
});

test('a range of extra days takes in both ends, also over New Year', () => {
  const off = (extra: string, ...days: [number, number, number][]) => {
    const own = new Calendar({ place: {}, extraDays: [extra], weekend: [] });
    return days.map(([year, month, day]) => Boolean(own.holiday(new Date(year, month - 1, day, 12))));
  };
  assert.deepEqual(off('2026-12-28 to 2027-01-02', [2026, 12, 27], [2026, 12, 28], [2027, 1, 2], [2027, 1, 3], [2027, 12, 30]), [false, true, true, false, false]);
  assert.deepEqual(off('12-27 to 01-05', [2027, 12, 26], [2027, 12, 27], [2028, 1, 5], [2028, 1, 6], [2030, 12, 31]), [false, true, true, false, true]);
  assert.deepEqual(off('02-29', [2027, 2, 28], [2027, 3, 1], [2028, 2, 29]), [false, false, true]);
});
