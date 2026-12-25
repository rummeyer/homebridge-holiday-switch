/**
 * The platform: the switches in the settings, and a look at the clock every
 * full minute to set them.
 */
import type { API, DynamicPlatformPlugin, Logging, PlatformAccessory, PlatformConfig } from 'homebridge';

import { readConfig } from './config.ts';
import type { PluginConfig } from './config.ts';
import { Calendar } from './days.ts';
import type { Kind } from './days.ts';
import { dayOf, nextDaysOff } from './holidays.ts';
import { PLATFORM_NAME, PLUGIN_NAME } from './settings.ts';
import { DaySwitch } from './switch.ts';

const MINUTE = 60_000;

export class HolidaySwitchPlatform implements DynamicPlatformPlugin {
  readonly #log: Logging;
  readonly #api: API;
  readonly #config: PluginConfig;
  readonly #cached = new Map<string, PlatformAccessory>();
  readonly #calendar: Calendar;
  readonly #switches: { days: Kind; daySwitch: DaySwitch }[] = [];
  #day = '';
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(log: Logging, raw: PlatformConfig, api: API) {
    this.#log = log;
    this.#api = api;
    const { config, problems } = readConfig(raw);
    this.#config = config;
    this.#calendar = new Calendar(config);
    for (const problem of problems) {
      log.error(`Left out: ${problem}`);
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
      const uuid = this.#uuid(config.id);
      const cached = this.#cached.get(uuid);
      this.#cached.delete(uuid);
      const accessory = cached ?? new this.#api.platformAccessory(config.name, uuid);
      this.#switches.push({ days: config.days, daySwitch: new DaySwitch(this.#api, this.#log, accessory, config) });
      if (!cached) {
        added.push(accessory);
      }
    }
    for (const id of this.#config.leftOut) {
      const uuid = this.#uuid(id);
      const { Service, Characteristic } = this.#api.hap;
      this.#cached.get(uuid)?.getService(Service.Switch)?.updateCharacteristic(Characteristic.On, false);
      this.#cached.delete(uuid);
    }
    if (!this.#config.place.country) {
      this.#log.warn('No country set: choose one in the settings');
    }
    this.#look();
    if (added.length) {
      this.#api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, added);
    }
    // What is left is no longer in the settings.
    if (this.#cached.size) {
      this.#api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [...this.#cached.values()]);
    }
  }

  #uuid(id: string): string {
    return this.#api.hap.uuid.generate(`${PLUGIN_NAME}:switch:${id}`);
  }

  /** Sets the switches, and comes back at the next full minute. */
  #look(): void {
    const now = new Date();
    const day = dayOf(now);
    if (day !== this.#day) {
      this.#day = day;
      this.#newDay(now);
    }
    for (const { days, daySwitch } of this.#switches) {
      daySwitch.look(now, this.#calendar.is(days, now));
    }
    this.#timer = setTimeout(() => this.#look(), MINUTE - (now.getTime() % MINUTE));
  }

  #newDay(now: Date): void {
    const { place, extraDays } = this.#config;
    const kind = this.#calendar.is('weekend', now) ? 'a weekend day' : 'a workday';
    const holiday = this.#calendar.holiday(now);
    const next = nextDaysOff(place, extraDays, this.#day, 2).find(({ day }) => day > this.#day);
    this.#log.info(`${this.#day} is ${holiday ? `a holiday, ${holiday.name}` : kind}.${next ? ` Next holiday: ${next.name}, ${next.day}` : ''}`);
  }
}
