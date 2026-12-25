/** Which days are holidays, where. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { dayOf, daysOff, exists, nextDaysOff, publicHolidays, regions, states } from '../src/holidays.ts';

const days = (country: string, state?: string, year = 2027) => publicHolidays({ country, state }, year).map(({ day }) => day);

test('Baden-Württemberg has its twelve holidays, the ones around Easter included', () => {
  assert.deepEqual(days('DE', 'BW'), [
    '2027-01-01', '2027-01-06', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-06',
    '2027-05-17', '2027-05-27', '2027-10-03', '2027-11-01', '2027-12-25', '2027-12-26',
  ]);
});

test('a state has other holidays than its neighbour, and the country only those of all', () => {
  assert.ok(days('DE', 'SN').includes('2027-10-31'), 'Reformation Day in Saxony');
  assert.ok(!days('DE', 'BW').includes('2027-10-31'));
  assert.ok(!days('DE').includes('2027-01-06'), 'Epiphany is not in all of Germany');
});

test('a holiday on a weekend counts on its substitute day as well', () => {
  const england = days('GB', 'ENG');
  assert.ok(england.includes('2027-12-27') && england.includes('2027-12-28'));
});

test('a holiday that begins at sunset counts on the day after, one of several days on each', () => {
  assert.ok(days('IL').includes('2027-10-11'), 'Yom Kippur');
  assert.ok(!days('IL').includes('2027-10-10'));
  assert.deepEqual(days('TR').filter((day) => day.startsWith('2027-03')), ['2027-03-09', '2027-03-10', '2027-03-11']);
});

test('an afternoon off is not a holiday', () => {
  assert.ok(!days('TR').includes('2027-10-28'));
  assert.ok(days('TR').includes('2027-10-29'));
  assert.ok(!days('CN').includes('2027-03-08'), 'from noon on');
});

test('a day has one name, and no country no holidays', () => {
  const all = days('US', 'CA');
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(publicHolidays({}, 2027), []);
});

test('extra days count every year or once, and not twice', () => {
  const place = { country: 'DE', state: 'BW' };
  const extra = ['12-24', '2027-05-07', '12-25', '02-29'];
  const names = (year: number) => daysOff(place, extra, year).filter(({ name }) => name === 'Extra day').map(({ day }) => day);
  assert.deepEqual(names(2027), ['2027-05-07', '2027-12-24']);
  assert.deepEqual(names(2028), ['2028-02-29', '2028-12-24']);
  assert.deepEqual(daysOff({}, ['12-24'], 2027), [{ day: '2027-12-24', name: 'Extra day' }], 'without a country too');
});

test('the next ones begin with today and go on into the next year', () => {
  assert.deepEqual(nextDaysOff({ country: 'DE', state: 'BW' }, [], '2026-12-26', 3), [
    { day: '2026-12-26', name: 'Boxing Day' },
    { day: '2027-01-01', name: 'New Year’s Day' },
    { day: '2027-01-06', name: 'Epiphany' },
  ]);
});

test('a day is that of the clock on the wall', () => {
  assert.equal(dayOf(new Date(2027, 0, 5, 0, 0, 1)), '2027-01-05');
  assert.equal(dayOf(new Date(2027, 11, 31, 23, 59, 59)), '2027-12-31');
  assert.equal(exists('2027-02-29'), false);
  assert.equal(exists('2027-13-01'), false);
  assert.equal(exists('2028-02-29'), true);
});

test('states and regions can be chosen where there are some', () => {
  assert.equal(states('DE').BW, 'Baden-Württemberg');
  assert.deepEqual(states('JP'), {});
  assert.ok('A' in regions('DE', 'BY'), 'Augsburg');
  assert.deepEqual(regions('DE', 'BW'), {});
});
