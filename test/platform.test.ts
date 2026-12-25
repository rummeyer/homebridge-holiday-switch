/** The whole plugin as Homebridge starts it, with a clock the test turns. */
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { afterEach, mock, test } from 'node:test';

import * as hap from '@homebridge/hap-nodejs';
import type { API, Logging, PlatformAccessory, PlatformConfig } from 'homebridge';

import register from '../src/index.ts';
import { HolidaySwitchPlatform } from '../src/platform.ts';

class Accessory extends hap.Accessory {
  context: Record<string, unknown> = {};
}

const HERE = { country: 'DE', state: 'BW' };
const MINUTE = 60_000;

afterEach(() => mock.timers.reset());

const clock = (now: Date) => mock.timers.enable({ apis: ['setTimeout', 'Date'], now });

/** Starts the platform with *config* and what Homebridge has *cached*. */
function start(config: object, cached: Accessory[] = []) {
  const events = new EventEmitter();
  const registered: Accessory[] = [];
  const updated: Accessory[] = [];
  const lines: string[] = [];
  const line = (level: string) => (message: string) => void lines.push(`${level}: ${message}`);
  const log = { info: line('info'), warn: line('warn'), error: line('error') } as unknown as Logging;
  const api = {
    hap, platformAccessory: Accessory, on: events.on.bind(events),
    registerPlatformAccessories: (_plugin: string, _platform: string, accessories: Accessory[]) => registered.push(...accessories),
    updatePlatformAccessories: (accessories: Accessory[]) => updated.push(...accessories),
  } as unknown as API;
  const platform = new HolidaySwitchPlatform(log, { platform: 'HolidaySwitch', ...config } as PlatformConfig, api);
  cached.forEach((accessory) => platform.configureAccessory(accessory as unknown as PlatformAccessory));
  events.emit('didFinishLaunching');
  const accessory = registered[0] ?? cached[0]!;
  const on = accessory.getService(hap.Service.Switch)!.getCharacteristic(hap.Characteristic.On);
  return {
    registered, updated, lines, accessory,
    on: () => on.value,
    byHand: (value: boolean) => on.handleSetRequest(value),
    stop: () => void events.emit('shutdown'),
  };
}

test('Homebridge is given the platform under its name', () => {
  const given: unknown[] = [];
  register({ registerPlatform: (...values: unknown[]) => given.push(...values) } as unknown as API);
  assert.deepEqual(given, ['homebridge-holiday-switch', 'HolidaySwitch', HolidaySwitchPlatform]);
});

test('on from midnight to midnight on a holiday', () => {
  clock(new Date(2027, 0, 5, 23, 58, 30));
  const plugin = start(HERE);
  assert.equal(plugin.accessory.displayName, 'Public Holiday');
  assert.equal(plugin.on(), false);
  assert.deepEqual(plugin.lines, ['info: 2027-01-05 is not a public holiday. Switch off', 'info: Next: Epiphany, 2027-01-06']);
  mock.timers.tick(MINUTE);
  assert.equal(plugin.on(), false);
  mock.timers.tick(MINUTE / 2);
  assert.equal(plugin.on(), true, 'at midnight sharp');
  for (let minute = 0; minute < 24 * 60 - 1; minute++) {
    mock.timers.tick(MINUTE);
  }
  assert.equal(plugin.on(), true, 'at 23:59 still');
  mock.timers.tick(MINUTE);
  assert.equal(plugin.on(), false);
  assert.equal(plugin.lines.length, 4, 'a line a day');
  plugin.stop();
});

test('started on a holiday it is on at once, and names the one after', () => {
  clock(new Date(2026, 11, 25, 10));
  const plugin = start(HERE);
  assert.equal(plugin.on(), true);
  assert.deepEqual(plugin.lines, ['info: 2026-12-25 is a public holiday: Christmas Day. Switch on', 'info: Next: Boxing Day, 2026-12-26']);
  plugin.stop();
});

test('switched by hand it stays so until midnight, also over a restart', async () => {
  clock(new Date(2027, 0, 5, 12));
  const first = start(HERE);
  await first.byHand(true);
  assert.equal(first.updated.length, 1, 'kept in the cache');
  mock.timers.tick(5 * MINUTE);
  assert.equal(first.on(), true);
  first.stop();

  const second = start(HERE, [first.accessory]);
  assert.deepEqual(second.registered, [], 'taken from the cache');
  assert.equal(second.on(), true);
  assert.match(second.lines[0]!, /not a public holiday\. Switch on, as set by hand/);
  await second.byHand(false);
  second.stop();

  mock.timers.setTime(new Date(2027, 0, 6, 0, 0, 5).getTime());
  const third = start(HERE, [first.accessory]);
  assert.equal(third.on(), true, 'a new day');
  third.stop();
});

test('without a country it says so, with a wrong one too, and the switch is there', () => {
  clock(new Date(2027, 0, 1, 12));
  const none = start({ name: 'Free' });
  assert.equal(none.accessory.displayName, 'Free');
  assert.equal(none.on(), false);
  assert.ok(none.lines.includes('warn: No country set: choose one in the settings'));
  none.stop();
  const wrong = start({ country: 'XX' });
  assert.equal(wrong.lines[0], 'error: Left out: no country "XX" is known');
  wrong.stop();
});

test('after shutdown it no longer looks at the clock', () => {
  clock(new Date(2027, 0, 5, 23, 59, 30));
  const plugin = start(HERE);
  plugin.stop();
  mock.timers.tick(MINUTE);
  assert.equal(plugin.on(), false);
});
