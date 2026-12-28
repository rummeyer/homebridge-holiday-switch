/** The settings: read, checked, and the same in the schema and on the page. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { DEFAULT_FROM, DEFAULT_NAME, DEFAULT_SWITCHES, DEFAULT_TO, DEFAULT_WEEKEND, NAMES, WEEKDAYS, nameOf, readConfig } from '../src/config.ts';
import { Calendar, KINDS, TYPES } from '../src/days.ts';
import { preview } from '../src/preview.ts';
import { PLATFORM_NAME } from '../src/settings.ts';
import { file, page } from './page.ts';

const of = (switches: unknown) => {
  const { config, problems } = readConfig({ switches });
  return { switches: config.switches, problems };
};

test('without settings there are four switches, from nine to six', () => {
  const { config, problems } = readConfig({});
  assert.deepEqual([config.place, config.extraDays, config.weekend, problems], [{}, [], [6, 0], []]);
  assert.deepEqual(config.switches.map(({ id, name, from, to }) => [id, name, from, to]), [
    ['holiday', 'Public Holiday', 540, 1080], ['noHoliday', 'No Holiday', 540, 1080],
    ['workday', 'Workday', 540, 1080], ['weekend', 'Weekend', 540, 1080],
  ]);
});

test('codes and weekdays are taken in small and capital letters', () => {
  const { config, problems } = readConfig({ country: 'de', state: 'by', region: 'a', weekend: ['Friday', 'saturday'], extraDays: ['12-24', ' 2027-05-07 ', '02-29'] });
  assert.deepEqual([config.place, config.weekend], [{ country: 'DE', state: 'BY', region: 'A' }, [5, 6]]);
  assert.deepEqual(config.extraDays, ['12-24', '2027-05-07', '02-29']);
  assert.deepEqual(problems, []);
  assert.deepEqual(readConfig({ weekend: [] }).config.weekend, []);
});

test('a switch has its own name and times, midnight being the end of the day', () => {
  assert.deepEqual(of([{ id: 'x1', days: 'dayOff', name: ' Lie-in ', from: '9:30', to: '00:00' }, { days: 'workday' }, { days: 'workday', name: 'Evening', from: '18:00', to: '20:00' }]), {
    switches: [
      { id: 'x1', days: 'dayOff', before: false, name: 'Lie-in', from: 570, to: 1440 },
      { id: 'Workday', days: 'workday', before: false, name: 'Workday', from: 540, to: 1080 },
      { id: 'Evening', days: 'workday', before: false, name: 'Evening', from: 1080, to: 1200 },
    ],
    problems: [],
  });
  assert.deepEqual(of([]), { switches: [], problems: [] });
});

test('a switch that cannot be is left out and said', () => {
  for (const times of [{ from: '18:00', to: '09:00' }, { from: '25:00' }, { to: 'noon' }, { from: '10:00', to: '10:00' }]) {
    const { switches, problems } = of([{ days: 'holiday', ...times }, { days: 'weekend' }]);
    assert.deepEqual(switches.map(({ days }) => days), ['weekend']);
    assert.match(problems.join(), /^the switch "Public Holiday": its times must be like 09:00/);
  }
  assert.match(of([{ days: 'sometimes' }]).problems.join(), /^a switch for "sometimes"/);
  assert.equal(of([null, 7]).problems.length, 2);
  const { config } = readConfig({ switches: [{ id: 'a', days: 'x' }, { days: 'x', name: 'Up' }, { days: 'workday', from: 'x' }, null] });
  assert.deepEqual(config.leftOut, ['a', 'Up', 'Workday', ''], 'and known by the same id');
  assert.deepEqual(of([{ days: 'workday' }, { days: 'workday' }]).problems, ['a second switch "Workday": give it a name of its own']);
});

test('a switch for several types of day, or the day before them', () => {
  assert.deepEqual(of([{ days: ['holiday', 'bridgeDay', 'holiday'] }, { days: ['weekend', 'holiday'], before: true }]), {
    switches: [
      { id: 'Bridge Day or Public Holiday', days: ['bridgeDay', 'holiday'], before: false, name: 'Bridge Day or Public Holiday', from: 540, to: 1080 },
      { id: 'Before a Day Off', days: ['weekend', 'holiday'], before: true, name: 'Before a Day Off', from: 540, to: 1080 },
    ],
    problems: [],
  });
  const { config, problems } = readConfig({ switches: [{ id: 'a', name: 'Up', days: [] }, { days: [] }, { id: 'b', days: ['workday', 'dayOff'] }] });
  assert.deepEqual([config.switches, config.leftOut], [[], ['a', '', 'b']]);
  assert.deepEqual(problems.slice(0, 2), ['the switch "Up": it needs at least one kind of day', 'the switch "Switch": it needs at least one kind of day']);
  assert.match(problems[2]!, /^a switch for "workday,dayOff": its days can be workday, bridgeDay/);
});

test('extra days can be a range, for one year or every year', () => {
  const read = readConfig({ extraDays: ['2027-05-07  TO 2027-05-14', '12-27 to 01-05', '12-24 to 12-24'] });
  assert.deepEqual([read.config.extraDays, read.problems], [['2027-05-07 to 2027-05-14', '12-27 to 01-05', '12-24'], []]);
  const wrong = ['2027-05-14 to 2027-05-07', '12-27 to 2027-01-05', '12-27 to', '12-27 to 13-01', '12-01 to 12-02 to 12-03'];
  const { config, problems } = readConfig({ extraDays: wrong });
  assert.deepEqual([config.extraDays, problems.length], [[], wrong.length]);
});

test('what else is wrong is left out and said', () => {
  const wrong = readConfig({ country: 'XX', state: 'BW' });
  assert.deepEqual(wrong.config.place, {});
  assert.deepEqual(wrong.problems, ['no country "XX" is known']);
  assert.deepEqual(readConfig({ country: 'DE', state: 'ZZ' }).problems, ['no state "ZZ" is known in DE']);
  assert.deepEqual(readConfig({ country: 'DE', state: 'BY', region: 'ZZ' }).problems, ['no region "ZZ" is known in DE-BY']);
  const { config, problems } = readConfig({ country: 7, extraDays: ['24.12.', '13-01', '2027-02-29', 5, '12-31'], weekend: ['sunday', 'Sonntag'] });
  assert.deepEqual([config.extraDays, config.weekend], [['12-31'], [0]]);
  assert.equal(problems.length, 5);
  assert.deepEqual(readConfig({ extraDays: '12-24' }).config.extraDays, []);
});

test('the preview offers what the place has, its next holidays, and when each switch is on', () => {
  const now = new Date(2027, 11, 20);
  const none = preview({}, now);
  assert.ok(Object.keys(none.countries).length > 150);
  assert.deepEqual([none.states, none.regions, none.next, none.switches], [{}, {}, [], []]);
  const bavaria = preview({ country: 'DE', state: 'BY', switches: [{ days: 'holiday' }, { days: 'x' }, { days: 'workday' }] }, now);
  assert.ok('BW' in bavaria.states && 'A' in bavaria.regions);
  assert.equal(bavaria.next.length, 12);
  assert.deepEqual(bavaria.switches, ['2027-12-25', null, '2027-12-20']);
  assert.deepEqual(preview({ switches: [{ days: 'holiday' }] }, now).switches, [null]);
  const switches = [{ days: ['workday'], to: '10:00' }];
  assert.deepEqual(preview({ switches }, new Date(2027, 11, 20, 9, 59)).switches, ['2027-12-20']);
  assert.deepEqual(preview({ switches }, new Date(2027, 11, 20, 10)).switches, ['2027-12-21'], 'over for today');
});

test('extra days in a row are one line of the next holidays', () => {
  const { next } = preview({ country: 'DE', extraDays: ['12-24 to 12-31'] }, new Date(2027, 11, 20));
  assert.deepEqual(next.slice(0, 4), [
    { day: '2027-12-24', name: 'Extra day' }, { day: '2027-12-25', name: 'Christmas Day' }, { day: '2027-12-26', name: 'Boxing Day' },
    { day: '2027-12-27', name: 'Extra day', to: '2027-12-31' },
  ]);
  assert.equal(next.length, 12);
});

test('schema and page know the same names and defaults', () => {
  const schema = JSON.parse(readFileSync(file('config.schema.json'), 'utf8'));
  const { switches, weekend, name } = schema.schema.properties;
  assert.equal(schema.pluginAlias, PLATFORM_NAME);
  assert.equal(name.default, DEFAULT_NAME);
  assert.deepEqual(weekend.items.enum.toSorted(), WEEKDAYS.toSorted());
  const { window, run } = page();
  run('homebridge-ui/public/settings.js');
  const own = JSON.parse(JSON.stringify(window.HolidaySettings));
  assert.deepEqual(own.DEFAULTS, { name: DEFAULT_NAME, from: DEFAULT_FROM, to: DEFAULT_TO });
  assert.deepEqual([own.DEFAULT_SWITCHES, own.DEFAULT_WEEKEND], [DEFAULT_SWITCHES, DEFAULT_WEEKEND]);
  assert.deepEqual(Object.keys(own.KINDS), [...KINDS]);
  assert.deepEqual(Object.keys(own.TYPES), [...TYPES]);
  assert.deepEqual(switches.items.properties.days.items.oneOf.map((each: any) => [each.enum[0], each.title]), Object.entries(own.TYPES));
  const { standard, ticked } = window.HolidaySettings;
  for (const kind of KINDS) {
    assert.equal(standard({ days: kind }), NAMES[kind]);
  }
  for (let ticks = 1; ticks < 16; ticks++) {
    const days = TYPES.filter((_, index) => ticks & (1 << index));
    for (const before of [false, true]) {
      assert.equal(standard({ days, before }), nameOf(days, before));
    }
  }
  // What a former kind ticks is the same days, but for holidays at the weekend.
  const calendar = new Calendar({ place: { country: 'DE', state: 'BW' }, extraDays: [], weekend: [0, 6] });
  for (const kind of KINDS) {
    const { types, before } = JSON.parse(JSON.stringify(ticked({ days: kind })));
    for (let day = 1; day <= 365; day++) {
      const date = new Date(2027, 0, day, 12);
      if (kind !== 'weekend' || !calendar.is('holiday', date)) {
        assert.equal(calendar.matches({ days: types, before }, date), calendar.is(kind, date), `${kind} ${date}`);
      }
    }
  }
});
