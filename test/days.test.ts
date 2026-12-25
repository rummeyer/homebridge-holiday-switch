/** Which day is of which kind. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { Calendar, KINDS } from '../src/days.ts';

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
  assert.equal(calendar.next('workday', today), '2027-01-13');
  assert.equal(calendar.next('weekend', today), '2027-01-16');
  assert.equal(calendar.next('holiday', today), '2027-03-26');
  assert.equal(calendar.next('bridgeDay', today), '2027-05-07');
  assert.equal(new Calendar({ place: {}, extraDays: [], weekend: [] }).next('dayOff', today), undefined);
});
