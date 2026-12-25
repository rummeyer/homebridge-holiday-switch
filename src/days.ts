/** The kinds of day a switch can be for, and which day is which. */
import { dayOf, daysOff } from './holidays.ts';
import type { Holiday, Place } from './holidays.ts';

export const KINDS = ['holiday', 'noHoliday', 'workday', 'weekend', 'dayOff', 'bridgeDay', 'beforeDayOff', 'beforeWorkday'] as const;
export type Kind = (typeof KINDS)[number];

export interface CalendarConfig {
  place: Place;
  /** "12-24" for every year, "2027-05-07" for one. */
  extraDays: string[];
  /** The days of the week that are the weekend, 0 for Sunday. */
  weekend: number[];
}

/** The day *days* after *date*, at noon, which every day has. */
export const daysAfter = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);

export class Calendar {
  readonly #config: CalendarConfig;
  readonly #years = new Map<number, Map<string, Holiday>>();

  constructor(config: CalendarConfig) {
    this.#config = config;
  }

  holiday(date: Date): Holiday | undefined {
    const year = date.getFullYear();
    let days = this.#years.get(year);
    if (!days) {
      days = new Map(daysOff(this.#config.place, this.#config.extraDays, year).map((holiday) => [holiday.day, holiday]));
      this.#years.set(year, days);
    }
    return days.get(dayOf(date));
  }

  is(kind: Kind, date: Date): boolean {
    const off = (days: number): boolean => this.is('dayOff', daysAfter(date, days));
    switch (kind) {
      case 'holiday': return Boolean(this.holiday(date));
      case 'noHoliday': return !this.holiday(date);
      case 'weekend': return this.#config.weekend.includes(date.getDay());
      case 'dayOff': return this.is('weekend', date) || this.is('holiday', date);
      case 'workday': return !off(0);
      // One workday between days off.
      case 'bridgeDay': return !off(0) && off(-1) && off(1);
      case 'beforeDayOff': return off(1);
      case 'beforeWorkday': return !off(1);
    }
  }

  /** The next day of this kind from *date* on, within a year or so. */
  next(kind: Kind, date: Date): string | undefined {
    for (let days = 0; days < 400; days++) {
      const day = daysAfter(date, days);
      if (this.is(kind, day)) {
        return dayOf(day);
      }
    }
    return undefined;
  }
}
