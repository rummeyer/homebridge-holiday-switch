/** What the settings page shows for the settings as they are being made. */
import { readConfig } from './config.ts';
import { countries, dayOf, nextDaysOff, regions, states } from './holidays.ts';
import type { Choices, Holiday } from './holidays.ts';

export interface Preview {
  countries: Choices;
  states: Choices;
  regions: Choices;
  next: Holiday[];
  problems: string[];
}

export function preview(raw: Record<string, unknown>, now = new Date()): Preview {
  const { config: { place, extraDays }, problems } = readConfig(raw);
  return {
    countries: countries(),
    states: place.country ? states(place.country) : {},
    regions: place.country && place.state ? regions(place.country, place.state) : {},
    next: nextDaysOff(place, extraDays, dayOf(now), 12),
    problems,
  };
}
