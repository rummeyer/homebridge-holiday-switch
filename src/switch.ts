/**
 * One of the switches: on between its two times on the days it is for.
 * Switched by hand it stays that way until its next time or midnight, also
 * over a restart.
 */
import type { API, Logging, PlatformAccessory, Service } from 'homebridge';

import type { SwitchConfig } from './config.ts';

/** What is kept about the switch between restarts. */
interface Context {
  /** What it was switched to by hand, until when, in ms, and the days and times it had then. */
  byHand?: { on: boolean; until: number; settings: string };
}

const MINUTE = 60_000;

export class DaySwitch {
  readonly #api: API;
  readonly #log: Logging;
  readonly #accessory: PlatformAccessory;
  readonly #config: SwitchConfig;
  readonly #service: Service;
  readonly #settings: string;
  #on: boolean | undefined;

  constructor(api: API, log: Logging, accessory: PlatformAccessory, config: SwitchConfig) {
    this.#api = api;
    this.#log = log;
    this.#accessory = accessory;
    this.#config = config;
    this.#settings = `${config.days}${config.before ? ' before' : ''} ${config.from}-${config.to}`;
    const context = accessory.context as Context;
    // With other settings since, what was set by hand is over.
    if (context.byHand && context.byHand.settings !== this.#settings) {
      delete context.byHand;
    }
    const { Service, Characteristic } = api.hap;
    accessory.getService(Service.AccessoryInformation)!
      .setCharacteristic(Characteristic.Manufacturer, 'Homebridge')
      .setCharacteristic(Characteristic.Model, 'Holiday Switch')
      .setCharacteristic(Characteristic.SerialNumber, config.id);
    this.#service = accessory.getService(Service.Switch) ?? accessory.addService(Service.Switch, config.name);
    this.#service.getCharacteristic(Characteristic.On).onSet((value) => this.#byHand(Boolean(value)));
  }

  /** Sets the switch to what it should be at *now*; *itsDay* says whether today is a day it is for. */
  look(now: Date, itsDay: boolean): void {
    const context = this.#accessory.context as Context;
    if (context.byHand && now.getTime() >= context.byHand.until) {
      delete context.byHand;
    }
    const { from, to } = this.#times(now);
    const on = context.byHand?.on ?? (itsDay && now.getTime() >= from && now.getTime() < to);
    if (on !== this.#on) {
      this.#on = on;
      this.#service.updateCharacteristic(this.#api.hap.Characteristic.On, on);
      this.#log.info(`${this.#config.name}: ${on ? 'on' : 'off'}`);
    }
  }

  /**
   * The moments the switch goes on and off on the day of *now*, and midnight
   * after it. As moments, not as what the clock shows: in the night the clocks
   * go back it shows an hour twice, and in the other leaves one out. Times in
   * that one are then an hour later, for as long.
   */
  #times(now: Date): { from: number; to: number; midnight: number } {
    const at = (minute: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minute).getTime();
    const from = at(this.#config.from);
    const to = at(this.#config.to);
    return { from, to: to > from ? to : from + (this.#config.to - this.#config.from) * MINUTE, midnight: at(24 * 60) };
  }

  #byHand(on: boolean): void {
    const now = Date.now();
    const { from, to, midnight } = this.#times(new Date(now));
    const until = [from, to, midnight].find((time) => time > now)!;
    this.#on = on;
    (this.#accessory.context as Context).byHand = { on, until, settings: this.#settings };
    this.#api.updatePlatformAccessories([this.#accessory]);
    this.#log.info(`${this.#config.name}: ${on ? 'on' : 'off'} by hand`);
  }
}
