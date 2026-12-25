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

const HOLIDAY = { id: 'h', days: 'holiday' };
const NO_HOLIDAY = { id: 'n', days: 'noHoliday' };
const HERE = { country: 'DE', state: 'BW', switches: [HOLIDAY, NO_HOLIDAY] };
const MINUTE = 60_000;

afterEach(() => mock.timers.reset());

const clock = (now: Date) => mock.timers.enable({ apis: ['setTimeout', 'Date'], now });

/** Starts the platform with *config* and what Homebridge has *cached*. */
function start(config: object, cached: Accessory[] = []) {
  const events = new EventEmitter();
  const registered: Accessory[] = [];
  const removed: Accessory[] = [];
  const updated: Accessory[] = [];
  const lines: string[] = [];
  const line = (level: string) => (message: string) => void lines.push(`${level}: ${message}`);
  const log = { info: line('info'), warn: line('warn'), error: line('error') } as unknown as Logging;
  const api = {
    hap, platformAccessory: Accessory, on: events.on.bind(events),
    registerPlatformAccessories: (_plugin: string, _platform: string, accessories: Accessory[]) => registered.push(...accessories),
    unregisterPlatformAccessories: (_plugin: string, _platform: string, accessories: Accessory[]) => removed.push(...accessories),
    updatePlatformAccessories: (accessories: Accessory[]) => updated.push(...accessories),
  } as unknown as API;
  const platform = new HolidaySwitchPlatform(log, { platform: 'HolidaySwitch', ...config } as PlatformConfig, api);
  cached.forEach((accessory) => platform.configureAccessory(accessory as unknown as PlatformAccessory));
  events.emit('didFinishLaunching');
  const all = [...cached.filter((accessory) => !removed.includes(accessory)), ...registered];
  const on = (index: number) => all[index]!.getService(hap.Service.Switch)!.getCharacteristic(hap.Characteristic.On);
  return {
    registered, removed, updated, lines, all,
    /** Whether the switch for holidays is on, and the other. */
    on: () => all.map((_, index) => on(index).value),
    byHand: (index: number, value: boolean) => on(index).handleSetRequest(value),
    stop: () => void events.emit('shutdown'),
  };
}

/** Lets the time go by, minute by minute as a clock does. */
const pass = (minutes: number) => {
  for (let minute = 0; minute < minutes; minute++) {
    mock.timers.tick(MINUTE);
  }
};

test('Homebridge is given the platform under its name', () => {
  const given: unknown[] = [];
  register({ registerPlatform: (...values: unknown[]) => given.push(...values) } as unknown as API);
  assert.deepEqual(given, ['homebridge-holiday-switch', 'HolidaySwitch', HolidaySwitchPlatform]);
});

test('each switch is on at its times on its days', () => {
  clock(new Date(2027, 0, 5, 8, 58, 30));
  const plugin = start({ ...HERE, switches: [{ ...HOLIDAY, from: '10:00', to: '10:05' }, NO_HOLIDAY] });
  assert.deepEqual(plugin.all.map(({ displayName }) => displayName), ['Public Holiday', 'No Holiday']);
  assert.deepEqual(plugin.on(), [false, false]);
  pass(1);
  assert.deepEqual(plugin.on(), [false, false]);
  mock.timers.tick(MINUTE / 2);
  assert.deepEqual(plugin.on(), [false, true], 'at nine sharp');
  pass(9 * 60 - 1);
  assert.deepEqual(plugin.on(), [false, true], 'at 17:59 still');
  pass(1);
  assert.deepEqual(plugin.on(), [false, false]);
  pass(16 * 60 - 1);
  assert.deepEqual(plugin.on(), [false, false], 'Epiphany, 9:59');
  pass(1);
  assert.deepEqual(plugin.on(), [true, false]);
  pass(5);
  assert.deepEqual(plugin.on(), [false, false]);
  assert.deepEqual(plugin.lines, [
    'info: 2027-01-05 is a workday. Next holiday: Epiphany, 2027-01-06',
    'info: Public Holiday: off', 'info: No Holiday: off', 'info: No Holiday: on', 'info: No Holiday: off',
    'info: 2027-01-06 is a holiday, Epiphany. Next holiday: Good Friday, 2027-03-26',
    'info: Public Holiday: on', 'info: Public Holiday: off',
  ]);
  plugin.stop();
});

test('a switch for the whole day goes on at midnight and off at the next', () => {
  clock(new Date(2027, 0, 5, 23, 59));
  const plugin = start({ ...HERE, switches: [{ ...HOLIDAY, from: '00:00', to: '00:00' }, NO_HOLIDAY] });
  assert.deepEqual(plugin.on(), [false, false]);
  pass(1);
  assert.deepEqual(plugin.on(), [true, false]);
  pass(24 * 60 - 1);
  assert.deepEqual(plugin.on(), [true, false]);
  pass(1);
  assert.deepEqual(plugin.on(), [false, false]);
  plugin.stop();
});

test('started within its times it is on at once', () => {
  clock(new Date(2026, 11, 25, 10));
  const plugin = start(HERE);
  assert.deepEqual(plugin.on(), [true, false]);
  plugin.stop();
});

test('workdays and weekends have theirs', () => {
  clock(new Date(2027, 0, 9, 10));
  const plugin = start({ ...HERE, switches: [{ days: 'workday' }, { days: 'weekend' }] });
  assert.deepEqual(plugin.all.map(({ displayName }) => displayName), ['Workday', 'Weekend']);
  assert.deepEqual(plugin.on(), [false, true], 'a Saturday');
  assert.match(plugin.lines[0]!, /2027-01-09 is a weekend day/);
  pass(2 * 24 * 60);
  assert.deepEqual(plugin.on(), [true, false], 'Monday');
  plugin.stop();
});

test('switched by hand it stays so until its next time, also over a restart', async () => {
  clock(new Date(2027, 0, 5, 12));
  const first = start(HERE);
  await first.byHand(1, false);
  await first.byHand(0, true);
  assert.equal(first.updated.length, 2, 'kept in the cache');
  pass(5);
  assert.deepEqual(first.on(), [true, false]);
  first.stop();

  const second = start(HERE, first.all);
  assert.deepEqual([second.registered, second.removed], [[], []], 'taken from the cache');
  assert.deepEqual(second.on(), [true, false]);
  pass(6 * 60 - 5);
  assert.deepEqual(second.on(), [false, false], 'at six');
  await second.byHand(1, true);
  pass(6 * 60 - 1);
  assert.deepEqual(second.on(), [false, true]);
  pass(1);
  assert.deepEqual(second.on(), [false, false], 'at midnight');
  second.stop();
});

test('a switch taken out of the settings goes from HomeKit, one renamed stays the same', () => {
  clock(new Date(2027, 0, 5, 12));
  const first = start(HERE);
  first.stop();
  const second = start({ ...HERE, switches: [{ ...HOLIDAY, name: 'Lie-in', days: 'dayOff' }] }, first.all);
  assert.deepEqual(second.removed.map(({ displayName }) => displayName), ['No Holiday']);
  assert.deepEqual(second.registered, []);
  second.stop();
});

test('a switch with a mistake in its settings stays in HomeKit, off, until it is put right', () => {
  clock(new Date(2027, 0, 5, 12));
  const first = start(HERE);
  first.stop();
  assert.deepEqual(first.on(), [false, true]);
  const second = start({ ...HERE, switches: [HOLIDAY, { ...NO_HOLIDAY, from: '19:00' }] }, first.all);
  assert.deepEqual([second.removed, second.registered], [[], []]);
  assert.match(second.lines[0]!, /^error: Left out: the switch "No Holiday"/);
  assert.deepEqual(second.on(), [false, false]);
  second.stop();
  const third = start(HERE, first.all);
  assert.deepEqual([third.registered, third.on()], [[], [false, true]]);
  third.stop();
});

test('new times end what was set by hand', async () => {
  clock(new Date(2027, 0, 5, 12));
  const first = start(HERE);
  await first.byHand(0, true);
  first.stop();
  const second = start({ ...HERE, switches: [{ ...HOLIDAY, to: '13:00' }, NO_HOLIDAY] }, first.all);
  assert.deepEqual(second.on(), [false, true]);
  second.stop();
});

test('in the nights the clocks change it goes on once', () => {
  const zone = process.env.TZ;
  process.env.TZ = 'Europe/Berlin';
  try {
    /** The times of day, in UTC, a Sunday switch goes on and off. */
    const night = (from: string, to: string, midnight: string) => {
      clock(new Date(midnight));
      const plugin = start({ switches: [{ days: 'weekend', from, to }] });
      const changes: string[] = [];
      for (let minute = 0, on = false; minute < 6 * 60; minute++) {
        pass(1);
        if (plugin.on()[0] !== on) {
          on = !on;
          changes.push(new Date().toISOString().slice(11, 16));
        }
      }
      plugin.stop();
      mock.timers.reset();
      return changes;
    };
    const back = '2026-10-24T22:00:00Z';
    assert.deepEqual(night('02:30', '02:45', back), ['00:30', '00:45'], 'half past two comes twice');
    const forward = '2027-03-27T23:00:00Z';
    assert.deepEqual(night('02:00', '03:00', forward), ['01:00', '02:00'], 'two to three does not come');
    assert.deepEqual(night('02:30', '03:15', forward), ['01:30', '02:15']);
    assert.deepEqual(night('01:30', '03:30', forward), ['00:30', '01:30']);
  } finally {
    if (zone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = zone;
    }
  }
});

test('without a country it says so, with a wrong one too, and the switches are there', () => {
  clock(new Date(2027, 0, 1, 12));
  const none = start({});
  assert.deepEqual(none.on(), [false, true, true, false]);
  assert.equal(none.lines[0], 'warn: No country set: choose one in the settings');
  none.stop();
  const wrong = start({ country: 'XX' });
  assert.equal(wrong.lines[0], 'error: Left out: no country "XX" is known');
  wrong.stop();
});

test('after shutdown it no longer looks at the clock', () => {
  clock(new Date(2027, 0, 5, 8, 59, 30));
  const plugin = start(HERE);
  plugin.stop();
  pass(1);
  assert.deepEqual(plugin.on(), [false, false]);
});
