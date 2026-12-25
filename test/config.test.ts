/** The settings: read, checked, and the same in the schema and on the page. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { DEFAULT_FROM, DEFAULT_NAME, DEFAULT_SWITCHES, DEFAULT_TO, DEFAULT_WEEKEND, NAMES, WEEKDAYS, readConfig } from '../src/config.ts';
import { KINDS } from '../src/days.ts';
import type { Kind } from '../src/days.ts';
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
      { id: 'x1', days: 'dayOff', name: 'Lie-in', from: 570, to: 1440 },
      { id: 'Workday', days: 'workday', name: 'Workday', from: 540, to: 1080 },
      { id: 'Evening', days: 'workday', name: 'Evening', from: 1080, to: 1200 },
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
  for (const [kind, [label, called]] of Object.entries<string[]>(own.KINDS)) {
    assert.equal(called, NAMES[kind as Kind]);
    assert.ok(switches.items.properties.days.oneOf.some((each: any) => each.title === label && each.enum[0] === kind));
  }
});
