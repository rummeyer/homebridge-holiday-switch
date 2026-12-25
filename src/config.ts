/**
 * The plugin's settings, checked: what cannot be used is left out and said,
 * so a slip in one of them does not take the switches away.
 */
import { countries, exists, regions, states } from './holidays.ts';
import type { Place } from './holidays.ts';

export const DEFAULT_NAME = 'Holiday Switch';

/** The two switches, by their key in the settings. */
export const KINDS = ['holiday', 'noHoliday'] as const;
export type Kind = (typeof KINDS)[number];

export const DEFAULT_SWITCHES: Record<Kind, { name: string; from: string; to: string }> = {
  holiday: { name: 'Public Holiday', from: '09:00', to: '18:00' },
  noHoliday: { name: 'No Holiday', from: '09:00', to: '18:00' },
};

/** A switch and when it is on, in minutes since midnight. */
export interface SwitchConfig {
  kind: Kind;
  name: string;
  from: number;
  to: number;
}

export interface PluginConfig {
  name: string;
  place: Place;
  /** Whether Saturday and Sunday count as holidays. */
  weekends: boolean;
  switches: SwitchConfig[];
  /** "12-24" for every year, "2027-05-07" for one. */
  extraDays: string[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** "09:30" in minutes since midnight. */
function minutes(time: string): number | undefined {
  const [, hour, minute] = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time) ?? [];
  return hour === undefined ? undefined : Number(hour) * 60 + Number(minute);
}

function readSwitch(kind: Kind, value: unknown, problems: string[]): SwitchConfig | undefined {
  const raw = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  if (raw.enabled === false) {
    return undefined;
  }
  const defaults = DEFAULT_SWITCHES[kind];
  const name = text(raw.name) || defaults.name;
  const from = minutes(text(raw.from) || defaults.from);
  // Until midnight is until the end of the day.
  const to = minutes(text(raw.to) || defaults.to) || 24 * 60;
  if (from !== undefined && minutes(text(raw.to) || defaults.to) !== undefined && from < to) {
    return { kind, name, from, to };
  }
  problems.push(`the times of "${name}" must be like 09:00, the second later than the first; it is on from ${defaults.from} to ${defaults.to}`);
  return { kind, name, from: minutes(defaults.from)!, to: minutes(defaults.to)! };
}

export function readConfig(raw: Record<string, unknown>): { config: PluginConfig; problems: string[] } {
  const problems: string[] = [];
  const place: Place = {};
  const country = text(raw.country).toUpperCase();
  const state = text(raw.state).toUpperCase();
  const region = text(raw.region).toUpperCase();
  if (country && !(country in countries())) {
    problems.push(`left out: no country "${country}" is known`);
  } else if (country) {
    place.country = country;
    if (state && !(state in states(country))) {
      problems.push(`left out: no state "${state}" is known in ${country}`);
    } else if (state) {
      place.state = state;
      if (region && !(region in regions(country, state))) {
        problems.push(`left out: no region "${region}" is known in ${country}-${state}`);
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
      problems.push(`left out: the extra day "${String(entry)}" is not a date like 12-24 or 2027-05-07`);
    }
  }
  const switches = KINDS.map((kind) => readSwitch(kind, raw[kind], problems)).filter((each) => each !== undefined);
  return { config: { name: text(raw.name) || DEFAULT_NAME, place, weekends: raw.weekends === true, switches, extraDays }, problems };
}
