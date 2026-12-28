/** The days a switch can be for, and which day is which. */
import { dayOf, daysOff } from './holidays.ts';
import type { Holiday, Place } from './holidays.ts';

/** Every day is exactly one of these. A holiday at the weekend is a holiday. */
export const TYPES = ['workday', 'bridgeDay', 'weekend', 'holiday'] as const;
export type DayType = (typeof TYPES)[number];

/** What a switch was for before several types could be ticked. These overlap, and go on as they were. */
export const KINDS = ['holiday', 'noHoliday', 'workday', 'weekend', 'dayOff', 'bridgeDay', 'beforeDayOff', 'beforeWorkday'] as const;
export type Kind = (typeof KINDS)[number];

/** The days a switch is for. */
export interface Days {
  days: DayType[] | Kind;
  /** On the day before instead. */
  before: boolean;
}

export interface CalendarConfig {
  place: Place;
  /** "12-24" for every year, "2027-05-07" for one, or two of them with " to " between. */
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

  typeOf(date: Date): DayType {
    return this.is('holiday', date) ? 'holiday' : this.is('weekend', date) ? 'weekend' : this.is('bridgeDay', date) ? 'bridgeDay' : 'workday';
  }

  /** Whether *date* is a day the switch is for. */
  matches({ days, before }: Days, date: Date): boolean {
    const day = before ? daysAfter(date, 1) : date;
    return typeof days === 'string' ? this.is(days, day) : days.includes(this.typeOf(day));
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

  /** The next day the switch is for from *date* on, within a year or so. */
  next(days: Days, date: Date): string | undefined {
    for (let ahead = 0; ahead < 400; ahead++) {
      const day = daysAfter(date, ahead);
      if (this.matches(days, day)) {
        return dayOf(day);
      }
    }
    return undefined;
  }
}
