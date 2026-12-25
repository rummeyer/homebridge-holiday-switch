/**
 * One of the switches: on between its two times on the days it is for.
 * Switched by hand it stays that way until its next time or midnight, also
 * over a restart.
 */
import type { API, Logging, PlatformAccessory, Service } from 'homebridge';

import type { SwitchConfig } from './config.ts';

/** What is kept about the switch between restarts. */
interface Context {
  /** What it was switched to by hand, and until when, in ms. */
  byHand?: { on: boolean; until: number };
}

export class DaySwitch {
  readonly #api: API;
  readonly #log: Logging;
  readonly #accessory: PlatformAccessory;
  readonly #config: SwitchConfig;
  readonly #service: Service;
  #on: boolean | undefined;

  constructor(api: API, log: Logging, accessory: PlatformAccessory, config: SwitchConfig) {
    this.#api = api;
    this.#log = log;
    this.#accessory = accessory;
    this.#config = config;
    const { Service, Characteristic } = api.hap;
    accessory.getService(Service.AccessoryInformation)!
      .setCharacteristic(Characteristic.Manufacturer, 'Homebridge')
      .setCharacteristic(Characteristic.Model, 'Holiday Switch')
      .setCharacteristic(Characteristic.SerialNumber, config.kind);
    this.#service = accessory.getService(Service.Switch) ?? accessory.addService(Service.Switch, config.name);
    this.#service.getCharacteristic(Characteristic.On).onSet((value) => this.#byHand(Boolean(value)));
  }

  /** Sets the switch to what it should be at *now*; *itsDay* says whether today is a day it is for. */
  look(now: Date, itsDay: boolean): void {
    const context = this.#accessory.context as Context;
    if (context.byHand && now.getTime() >= context.byHand.until) {
      delete context.byHand;
    }
    const minute = now.getHours() * 60 + now.getMinutes();
    const on = context.byHand?.on ?? (itsDay && minute >= this.#config.from && minute < this.#config.to);
    if (on !== this.#on) {
      this.#on = on;
      this.#service.updateCharacteristic(this.#api.hap.Characteristic.On, on);
      this.#log.info(`${this.#config.name}: ${on ? 'on' : 'off'}`);
    }
  }

  #byHand(on: boolean): void {
    const now = new Date();
    const until = [this.#config.from, this.#config.to, 24 * 60]
      .map((minute) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minute).getTime())
      .find((time) => time > now.getTime())!;
    this.#on = on;
    (this.#accessory.context as Context).byHand = { on, until };
    this.#api.updatePlatformAccessories([this.#accessory]);
    this.#log.info(`${this.#config.name}: ${on ? 'on' : 'off'} by hand`);
  }
}
