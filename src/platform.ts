/**
 * The platform: the switches in the settings, and a look at the clock every
 * full minute to set them.
 */
import type { API, DynamicPlatformPlugin, Logging, PlatformAccessory, PlatformConfig } from 'homebridge';

import { readConfig } from './config.ts';
import type { PluginConfig } from './config.ts';
import { dayOf, daysOff, nextDaysOff } from './holidays.ts';
import { PLATFORM_NAME, PLUGIN_NAME } from './settings.ts';
import { DaySwitch } from './switch.ts';

const MINUTE = 60_000;

export class HolidaySwitchPlatform implements DynamicPlatformPlugin {
  readonly #log: Logging;
  readonly #api: API;
  readonly #config: PluginConfig;
  readonly #cached = new Map<string, PlatformAccessory>();
  readonly #switches: { onHolidays: boolean; daySwitch: DaySwitch }[] = [];
  #day = '';
  #holiday = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(log: Logging, raw: PlatformConfig, api: API) {
    this.#log = log;
    this.#api = api;
    const { config, problems } = readConfig(raw);
    this.#config = config;
    for (const problem of problems) {
      log.error(`Settings: ${problem}`);
    }
    api.on('didFinishLaunching', () => this.#launch());
    api.on('shutdown', () => clearTimeout(this.#timer));
  }

  /** Homebridge replays cached accessories here before `didFinishLaunching`. */
  configureAccessory(accessory: PlatformAccessory): void {
    this.#cached.set(accessory.UUID, accessory);
  }

  #launch(): void {
    const added: PlatformAccessory[] = [];
    for (const config of this.#config.switches) {
      const uuid = this.#api.hap.uuid.generate(`${PLUGIN_NAME}:${config.kind}`);
      const cached = this.#cached.get(uuid);
      this.#cached.delete(uuid);
      const accessory = cached ?? new this.#api.platformAccessory(config.name, uuid);
      this.#switches.push({ onHolidays: config.kind === 'holiday', daySwitch: new DaySwitch(this.#api, this.#log, accessory, config) });
      if (!cached) {
        added.push(accessory);
      }
    }
    if (!this.#config.place.country) {
      this.#log.warn('No country set: choose one in the settings');
    }
    this.#look();
    if (added.length) {
      this.#api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, added);
    }
    // What is left is switched off in the settings.
    if (this.#cached.size) {
      this.#api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [...this.#cached.values()]);
    }
  }

  /** Sets the switches, and comes back at the next full minute. */
  #look(): void {
    const now = new Date();
    const day = dayOf(now);
    if (day !== this.#day) {
      this.#day = day;
      this.#newDay(now);
    }
    for (const { onHolidays, daySwitch } of this.#switches) {
      daySwitch.look(now, onHolidays === this.#holiday);
    }
    this.#timer = setTimeout(() => this.#look(), MINUTE - (now.getTime() % MINUTE));
  }

  #newDay(now: Date): void {
    const { place, extraDays, weekends } = this.#config;
    const holiday = daysOff(place, extraDays, now.getFullYear()).find(({ day }) => day === this.#day);
    const weekend = weekends && [0, 6].includes(now.getDay());
    this.#holiday = Boolean(holiday) || weekend;
    const what = holiday ? `a holiday: ${holiday.name}` : weekend ? 'a weekend, which counts as a holiday' : 'not a holiday';
    const next = nextDaysOff(place, extraDays, this.#day, 2).find(({ day }) => day > this.#day);
    this.#log.info(`${this.#day} is ${what}.${next ? ` Next: ${next.name}, ${next.day}` : ''}`);
  }
}
