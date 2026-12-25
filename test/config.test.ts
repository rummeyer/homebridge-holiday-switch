/** The settings: read, checked, and the same in the schema and on the page. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { DEFAULT_NAME, DEFAULT_SWITCHES, KINDS, readConfig } from '../src/config.ts';
import { preview } from '../src/preview.ts';
import { PLATFORM_NAME } from '../src/settings.ts';
import { file, page } from './page.ts';

const HOLIDAY = { kind: 'holiday', name: 'Public Holiday', from: 540, to: 1080 };
const NO_HOLIDAY = { kind: 'noHoliday', name: 'No Holiday', from: 540, to: 1080 };

test('without settings there are both switches, from nine to six', () => {
  assert.deepEqual(readConfig({}), {
    config: { name: DEFAULT_NAME, place: {}, weekends: false, switches: [HOLIDAY, NO_HOLIDAY], extraDays: [] }, problems: [],
  });
});

test('codes are taken in small letters too', () => {
  const { config, problems } = readConfig({ name: ' Free ', country: 'de', state: 'by', region: 'a', weekends: true, extraDays: ['12-24', ' 2027-05-07 ', '02-29'] });
  assert.deepEqual([config.name, config.place, config.weekends], ['Free', { country: 'DE', state: 'BY', region: 'A' }, true]);
  assert.deepEqual(config.extraDays, ['12-24', '2027-05-07', '02-29']);
  assert.deepEqual(problems, []);
});

test('a switch has its own name and times, midnight being the end of the day, or is left out', () => {
  const { config, problems } = readConfig({ holiday: { name: 'Lie-in', from: '9:30', to: '00:00' }, noHoliday: { enabled: false, from: 'x' } });
  assert.deepEqual(config.switches, [{ kind: 'holiday', name: 'Lie-in', from: 570, to: 1440 }]);
  assert.deepEqual(problems, []);
});

test('times that cannot be are said, and the usual ones taken', () => {
  for (const times of [{ from: '18:00', to: '09:00' }, { from: '25:00' }, { to: 'noon' }, { from: '10:00', to: '10:00' }]) {
    const { config, problems } = readConfig({ holiday: times });
    assert.deepEqual(config.switches, [HOLIDAY, NO_HOLIDAY]);
    assert.equal(problems.length, 1, JSON.stringify(times));
    assert.match(problems[0]!, /"Public Holiday" must be like 09:00/);
  }
});

test('what is wrong is left out and said', () => {
  const wrong = readConfig({ country: 'XX', state: 'BW' });
  assert.deepEqual(wrong.config.place, {});
  assert.deepEqual(wrong.problems, ['left out: no country "XX" is known']);
  assert.deepEqual(readConfig({ country: 'DE', state: 'ZZ' }).problems, ['left out: no state "ZZ" is known in DE']);
  assert.deepEqual(readConfig({ country: 'DE', state: 'BY', region: 'ZZ' }).problems, ['left out: no region "ZZ" is known in DE-BY']);
  const { config, problems } = readConfig({ country: 7, extraDays: ['24.12.', '13-01', '2027-02-29', 5, '12-31'] });
  assert.deepEqual(config.extraDays, ['12-31']);
  assert.equal(problems.length, 4);
  assert.deepEqual(readConfig({ extraDays: '12-24' }).config.extraDays, []);
});

test('the preview offers what the place has, and its next holidays', () => {
  const now = new Date(2027, 11, 20);
  const none = preview({}, now);
  assert.ok(Object.keys(none.countries).length > 150);
  assert.deepEqual([none.states, none.regions, none.next], [{}, {}, []]);
  const bavaria = preview({ country: 'DE', state: 'BY' }, now);
  assert.ok('BW' in bavaria.states && 'A' in bavaria.regions);
  assert.equal(bavaria.next.length, 12);
  assert.equal(bavaria.next[0]!.day, '2027-12-25');
});

test('schema and page know the plugin by the same names', () => {
  const schema = JSON.parse(readFileSync(file('config.schema.json'), 'utf8'));
  assert.equal(schema.pluginAlias, PLATFORM_NAME);
  assert.equal(schema.schema.properties.name.default, DEFAULT_NAME);
  for (const kind of KINDS) {
    const { name, from, to } = schema.schema.properties[kind].properties;
    assert.deepEqual({ name: name.placeholder, from: from.placeholder, to: to.placeholder }, DEFAULT_SWITCHES[kind]);
  }
  const { window, run } = page();
  run('homebridge-ui/public/settings.js');
  assert.equal(window.HolidaySettings.DEFAULT_NAME, DEFAULT_NAME);
  assert.deepEqual(JSON.parse(JSON.stringify(window.HolidaySettings.SWITCHES)), DEFAULT_SWITCHES);
});
