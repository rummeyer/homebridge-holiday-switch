/**
 * The plugin's settings, checked: what cannot be used is left out and said,
 * so a slip in one of them does not take the switch away.
 */
import { countries, exists, regions, states } from './holidays.ts';
import type { Place } from './holidays.ts';

export const DEFAULT_NAME = 'Public Holiday';

export interface PluginConfig {
  name: string;
  place: Place;
  /** "12-24" for every year, "2027-05-07" for one. */
  extraDays: string[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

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
  return { config: { name: text(raw.name) || DEFAULT_NAME, place, extraDays }, problems };
}
