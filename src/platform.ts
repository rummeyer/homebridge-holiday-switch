/**
 * The platform: one switch, set at midnight to whether the day is a public
 * holiday. Switched by hand it stays that way until the next midnight, also
 * over a restart.
 */
import type { API, DynamicPlatformPlugin, Logging, PlatformAccessory, PlatformConfig, Service } from 'homebridge';

import { readConfig } from './config.ts';
import type { PluginConfig } from './config.ts';
import { dayOf, daysOff, nextDaysOff } from './holidays.ts';
import { PLATFORM_NAME, PLUGIN_NAME } from './settings.ts';

/** What is kept about the switch between restarts. */
interface Context {
  /** The day it was switched by hand, and to what. */
  byHand?: { day: string; on: boolean };
}

/** At most this long until the next look at the clock, which may be set or stand still in between. */
const LOOK_EVERY = 60_000;

export class HolidaySwitchPlatform implements DynamicPlatformPlugin {
  readonly #log: Logging;
  readonly #api: API;
  readonly #config: PluginConfig;
  readonly #cached: PlatformAccessory[] = [];
  #accessory!: PlatformAccessory;
  #switch!: Service;
  #day = '';
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(log: Logging, raw: PlatformConfig, api: API) {
    this.#log = log;
    this.#api = api;
    const { config, problems } = readConfig(raw);
    this.#config = config;
    for (const problem of problems) {
      log.error(`Left out: ${problem}`);
    }
    api.on('didFinishLaunching', () => this.#launch());
    api.on('shutdown', () => clearTimeout(this.#timer));
  }

  /** Homebridge replays cached accessories here before `didFinishLaunching`. */
  configureAccessory(accessory: PlatformAccessory): void {
    this.#cached.push(accessory);
  }

  #launch(): void {
    const { Service, Characteristic, uuid } = this.#api.hap;
    const { name, place, extraDays } = this.#config;
    const id = uuid.generate(`${PLUGIN_NAME}:switch`);
    const cached = this.#cached.find((accessory) => accessory.UUID === id);
    this.#accessory = cached ?? new this.#api.platformAccessory(name, id);
    this.#accessory.getService(Service.AccessoryInformation)!
      .setCharacteristic(Characteristic.Manufacturer, 'Homebridge')
      .setCharacteristic(Characteristic.Model, 'Holiday Switch')
      .setCharacteristic(Characteristic.SerialNumber, 'holiday-switch');
    this.#switch = this.#accessory.getService(Service.Switch) ?? this.#accessory.addService(Service.Switch, name);
    this.#switch.getCharacteristic(Characteristic.On).onSet((value) => this.#byHand(Boolean(value)));
    this.#look();
    if (!cached) {
      this.#api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [this.#accessory]);
    }
    if (!place.country) {
      this.#log.warn('No country set: choose one in the settings');
    }
    const [next] = nextDaysOff(place, extraDays, this.#day, 2).filter((holiday) => holiday.day > this.#day);
    if (next) {
      this.#log.info(`Next: ${next.name}, ${next.day}`);
    }
  }

  /** Sets the switch if a new day has begun, and comes back at midnight at the latest. */
  #look(): void {
    const now = new Date();
    const day = dayOf(now);
    if (day !== this.#day) {
      this.#day = day;
      this.#newDay();
    }
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    this.#timer = setTimeout(() => this.#look(), Math.min(midnight.getTime() - now.getTime(), LOOK_EVERY));
  }

  #newDay(): void {
    const { place, extraDays } = this.#config;
    const holiday = daysOff(place, extraDays, Number(this.#day.slice(0, 4))).find(({ day }) => day === this.#day);
    const { byHand } = this.#accessory.context as Context;
    const kept = byHand?.day === this.#day ? byHand : undefined;
    const on = kept ? kept.on : Boolean(holiday);
    this.#switch.updateCharacteristic(this.#api.hap.Characteristic.On, on);
    const what = holiday ? `${this.#day} is a public holiday: ${holiday.name}` : `${this.#day} is not a public holiday`;
    this.#log.info(`${what}. Switch ${on ? 'on' : 'off'}${kept ? ', as set by hand' : ''}`);
  }

  #byHand(on: boolean): void {
    (this.#accessory.context as Context).byHand = { day: this.#day, on };
    this.#api.updatePlatformAccessories([this.#accessory]);
    this.#log.info(`Switched ${on ? 'on' : 'off'} by hand, until midnight`);
  }
}
