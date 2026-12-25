/** What the settings page shows for the settings as they are being made. */
import { readConfig, readSwitch } from './config.ts';
import { Calendar } from './days.ts';
import { countries, dayOf, nextDaysOff, regions, states } from './holidays.ts';
import type { Choices, Holiday } from './holidays.ts';

export interface Preview {
  countries: Choices;
  states: Choices;
  regions: Choices;
  /** The next holidays. */
  next: Holiday[];
  /** For each switch in the list the next day it is on, if there is one. */
  switches: (string | null)[];
  problems: string[];
}

export function preview(raw: Record<string, unknown>, now = new Date()): Preview {
  const { config, problems } = readConfig(raw);
  const { place, extraDays } = config;
  const calendar = new Calendar(config);
  return {
    countries: countries(),
    states: place.country ? states(place.country) : {},
    regions: place.country && place.state ? regions(place.country, place.state) : {},
    next: nextDaysOff(place, extraDays, dayOf(now), 12),
    switches: (Array.isArray(raw.switches) ? raw.switches : []).map((entry) => {
      const read = readSwitch(entry);
      return typeof read === 'string' ? null : calendar.next(read.days, now) ?? null;
    }),
    problems,
  };
}
