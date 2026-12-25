/** The settings: read, checked, and the same in the schema and on the page. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { DEFAULT_NAME, readConfig } from '../src/config.ts';
import { preview } from '../src/preview.ts';
import { PLATFORM_NAME } from '../src/settings.ts';
import { file, page } from './page.ts';

test('without settings there is a name and nothing else', () => {
  assert.deepEqual(readConfig({}), { config: { name: 'Public Holiday', place: {}, extraDays: [] }, problems: [] });
});

test('codes are taken in small letters too', () => {
  const { config, problems } = readConfig({ name: ' Feiertag ', country: 'de', state: 'by', region: 'a', extraDays: ['12-24', ' 2027-05-07 ', '02-29'] });
  assert.deepEqual(config, { name: 'Feiertag', place: { country: 'DE', state: 'BY', region: 'A' }, extraDays: ['12-24', '2027-05-07', '02-29'] });
  assert.deepEqual(problems, []);
});

test('what is wrong is left out and said', () => {
  assert.deepEqual(readConfig({ country: 'XX', state: 'BW' }), {
    config: { name: DEFAULT_NAME, place: {}, extraDays: [] }, problems: ['no country "XX" is known'],
  });
  assert.deepEqual(readConfig({ country: 'DE', state: 'ZZ' }).problems, ['no state "ZZ" is known in DE']);
  assert.deepEqual(readConfig({ country: 'DE', state: 'BY', region: 'ZZ' }).problems, ['no region "ZZ" is known in DE-BY']);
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
  const { window, run } = page();
  run('homebridge-ui/public/settings.js');
  assert.equal(window.HolidaySettings.DEFAULT_NAME, DEFAULT_NAME);
});
