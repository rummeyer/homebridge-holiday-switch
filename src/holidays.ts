/**
 * The public holidays of a place, calculated by date-holidays without asking
 * any server.
 *
 * Days are written as "2027-12-25" throughout: a holiday is a day on the
 * calendar at home, not a moment in time.
 */
import Holidays from 'date-holidays';

export interface Place {
  country?: string;
  state?: string;
  region?: string;
}

/** Code and name of each country, state or region to choose from. */
export type Choices = Record<string, string>;

export interface Holiday {
  day: string;
  name: string;
}

/** What a day is called that is one only by the settings. */
export const EXTRA = 'Extra day';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** *date* on the calendar of this machine. */
export function dayOf(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export const countries = (): Choices => new Holidays().getCountries('en') ?? {};

export const states = (country: string): Choices => new Holidays().getStates(country, 'en') ?? {};

export const regions = (country: string, state: string): Choices => new Holidays().getRegions(country, state, 'en') ?? {};

/**
 * The days a holiday covers around noon. That leaves out afternoons off, which
 * begin at noon or later, and gives the right day to a holiday that begins at sunset the
 * day before: "2027-04-22 00:00:00 -0600" begins at 18:00 on the 21st.
 */
function daysOf(date: string, hours: number): string[] {
  const [, day, time, sign, shift] = /^(\d+-\d\d-\d\d) (\d\d:\d\d:\d\d)(?: ([+-])(\d\d)\d\d)?/.exec(date)!;
  const start = Date.parse(`${day}T${time}Z`) + Number(`${sign ?? ''}${shift ?? 0}`) * HOUR;
  const days: string[] = [];
  for (let noon = Math.floor(start / DAY) * DAY + 12 * HOUR; noon < start + hours * HOUR; noon += DAY) {
    if (noon > start) {
      days.push(new Date(noon).toISOString().slice(0, 10));
    }
  }
  return days;
}

/** Every public holiday of *place* in *year*, in order; one a day. */
export function publicHolidays(place: Place, year: number): Holiday[] {
  if (!place.country) {
    return [];
  }
  const calendar = new Holidays(place.country, place.state ?? '', place.region ?? '', { types: ['public'] });
  const found = new Map<string, string>();
  // The year before as well: a holiday of several days may reach into this one.
  for (const holiday of [...calendar.getHolidays(year - 1, 'en'), ...calendar.getHolidays(year, 'en')]) {
    const hours = (holiday.end.getTime() - holiday.start.getTime()) / HOUR;
    for (const day of daysOf(holiday.date, hours)) {
      if (day.startsWith(`${year}-`) && !found.has(day)) {
        found.set(day, holiday.name);
      }
    }
  }
  return [...found].map(([day, name]) => ({ day, name })).sort((a, b) => a.day.localeCompare(b.day));
}

/** Whether *extra*, a day or "one to another", takes in *day*. */
function covers(extra: string, day: string): boolean {
  const [from, to = from] = extra.split(' to ') as [string, string?];
  // Without a year it is for every year.
  const own = day.slice(-from.length);
  // "12-27 to 01-05" goes over New Year.
  return from <= to ? own >= from && own <= to : own >= from || own <= to;
}

/** The holidays of *place* and the *extraDays* in *year*, in order. */
export function daysOff(place: Place, extraDays: string[], year: number): Holiday[] {
  const days = publicHolidays(place, year);
  const known = new Set(days.map(({ day }) => day));
  for (let date = new Date(year, 0, 1, 12); extraDays.length && date.getFullYear() === year; date.setDate(date.getDate() + 1)) {
    const day = dayOf(date);
    if (!known.has(day) && extraDays.some((extra) => covers(extra, day))) {
      days.push({ day, name: EXTRA });
    }
  }
  return days.sort((a, b) => a.day.localeCompare(b.day));
}

/** Whether the calendar has this day: 2027-02-29 it has not. */
export function exists(day: string): boolean {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}

/** The next *count* days off from *today* on. */
export function nextDaysOff(place: Place, extraDays: string[], today: string, count: number): Holiday[] {
  const year = Number(today.slice(0, 4));
  return [...daysOff(place, extraDays, year), ...daysOff(place, extraDays, year + 1)]
    .filter((holiday) => holiday.day >= today)
    .slice(0, count);
}
