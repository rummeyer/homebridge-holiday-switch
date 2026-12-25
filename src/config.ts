/**
 * The plugin's settings, checked: what cannot be used is left out and said,
 * so a slip in one of them does not take the switches away.
 */
import { KINDS } from './days.ts';
import type { CalendarConfig, Kind } from './days.ts';
import { countries, exists, regions, states } from './holidays.ts';
import type { Place } from './holidays.ts';

export const DEFAULT_NAME = 'Holiday Switch';
export const DEFAULT_FROM = '09:00';
export const DEFAULT_TO = '18:00';

/** What a switch is called if it has no name of its own. */
export const NAMES: Record<Kind, string> = {
  holiday: 'Public Holiday',
  noHoliday: 'No Holiday',
  workday: 'Workday',
  weekend: 'Weekend',
  dayOff: 'Day Off',
  bridgeDay: 'Bridge Day',
  beforeDayOff: 'Before a Day Off',
  beforeWorkday: 'Before a Workday',
};

/** The switches there are without any in the settings. */
export const DEFAULT_SWITCHES: { id: string; days: Kind }[] = [
  { id: 'holiday', days: 'holiday' },
  { id: 'noHoliday', days: 'noHoliday' },
  { id: 'workday', days: 'workday' },
  { id: 'weekend', days: 'weekend' },
];

export const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const DEFAULT_WEEKEND = ['saturday', 'sunday'];

/** A switch and when it is on, in minutes since midnight. */
export interface SwitchConfig {
  /** What it is known by to HomeKit, whatever its name. */
  id: string;
  days: Kind;
  name: string;
  from: number;
  to: number;
}

export interface PluginConfig extends CalendarConfig {
  switches: SwitchConfig[];
  /** The ids of those left out for a mistake, which are to stay in HomeKit until it is put right. */
  leftOut: string[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** "09:30" in minutes since midnight. */
function minutes(time: string): number {
  const [, hour, minute] = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time) ?? [];
  return hour === undefined ? NaN : Number(hour) * 60 + Number(minute);
}

/** What HomeKit knows an entry of the list by: its id, or else its name. */
function idOf(value: unknown): string {
  const raw = (value ?? {}) as Record<string, unknown>;
  return text(raw.id) || text(raw.name) || (NAMES[raw.days as Kind] ?? '');
}

/** One entry of the list, or what is wrong with it. */
export function readSwitch(value: unknown): SwitchConfig | string {
  const raw = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const days = KINDS.find((kind) => kind === raw.days);
  if (!days) {
    return `a switch for "${String(raw.days)}", which is none of ${KINDS.join(', ')}`;
  }
  const name = text(raw.name) || NAMES[days];
  const from = minutes(text(raw.from) || DEFAULT_FROM);
  const end = minutes(text(raw.to) || DEFAULT_TO);
  // Until midnight is until the end of the day.
  const to = end === 0 ? 24 * 60 : end;
  if (!(from < to)) {
    return `the switch "${name}": its times must be like 09:00, the second later than the first`;
  }
  return { id: idOf(raw), days, name, from, to };
}

export function readConfig(raw: Record<string, unknown>): { config: PluginConfig; problems: string[] } {
  const problems: string[] = [];
  const place: Place = {};
  const country = text(raw.country).toUpperCase();
  const state = text(raw.state).toUpperCase();
  const region = text(raw.region).toUpperCase();
  if (country && !(country in countries())) {
    problems.push(`no country "${country}" is known`);
  } else if (country) {
    place.country = country;
    if (state && !(state in states(country))) {
      problems.push(`no state "${state}" is known in ${country}`);
    } else if (state) {
      place.state = state;
      if (region && !(region in regions(country, state))) {
        problems.push(`no region "${region}" is known in ${country}-${state}`);
      } else if (region) {
        place.region = region;
      }
    }
  }
  const extraDays: string[] = [];
  for (const entry of Array.isArray(raw.extraDays) ? raw.extraDays : []) {
    const day = text(entry);
    // Any leap year will do for a day of every year.
    if (/^\d\d-\d\d$/.test(day) ? exists(`2028-${day}`) : /^\d{4}-\d\d-\d\d$/.test(day) && exists(day)) {
      extraDays.push(day);
    } else {
      problems.push(`the extra day "${String(entry)}" is not a date like 12-24 or 2027-05-07`);
    }
  }
  const weekend: number[] = [];
  for (const entry of Array.isArray(raw.weekend) ? raw.weekend : DEFAULT_WEEKEND) {
    const day = WEEKDAYS.indexOf(text(entry).toLowerCase());
    if (day >= 0) {
      weekend.push(day);
    } else {
      problems.push(`the weekend day "${String(entry)}" is none of ${WEEKDAYS.join(', ')}`);
    }
  }
  const switches: SwitchConfig[] = [];
  const leftOut: string[] = [];
  for (const entry of Array.isArray(raw.switches) ? raw.switches : DEFAULT_SWITCHES) {
    const read = readSwitch(entry);
    if (typeof read === 'string') {
      problems.push(read);
      leftOut.push(idOf(entry));
    } else if (switches.some(({ id }) => id === read.id)) {
      problems.push(`a second switch "${read.name}": give it a name of its own`);
    } else {
      switches.push(read);
    }
  }
  return { config: { place, extraDays, weekend, switches, leftOut }, problems };
}
