/** What the settings page shows for the settings as they are being made. */
import { readConfig, readSwitch } from './config.ts';
import { Calendar, daysAfter } from './days.ts';
import { EXTRA, countries, dayOf, nextDaysOff, regions, states } from './holidays.ts';
import type { Choices, Holiday } from './holidays.ts';

export interface Preview {
  countries: Choices;
  states: Choices;
  regions: Choices;
  /** The next holidays; extra days in a row as one, up to its last. */
  next: (Holiday & { to?: string })[];
  /** For each switch in the list the next day it goes on, or is on today, if there is one. */
  switches: (string | null)[];
  problems: string[];
}

/** The first *count* of *holidays*, extra days in a row being one. */
function inShort(holidays: Holiday[], count: number): Preview['next'] {
  const short: Preview['next'] = [];
  for (const { day, name } of holidays) {
    const last = short.at(-1);
    if (last && name === EXTRA && last.name === EXTRA && dayOf(daysAfter(new Date(`${last.to ?? last.day}T12:00:00`), 1)) === day) {
      last.to = day;
    } else if (short.length === count) {
      break;
    } else {
      short.push({ day, name });
    }
  }
  return short;
}

export function preview(raw: Record<string, unknown>, now = new Date()): Preview {
  const { config, problems } = readConfig(raw);
  const { place, extraDays } = config;
  const calendar = new Calendar(config);
  return {
    countries: countries(),
    states: place.country ? states(place.country) : {},
    regions: place.country && place.state ? regions(place.country, place.state) : {},
    next: inShort(nextDaysOff(place, extraDays, dayOf(now), Infinity), 12),
    switches: (Array.isArray(raw.switches) ? raw.switches : []).map((entry) => {
      const read = readSwitch(entry);
      if (typeof read === 'string') {
        return null;
      }
      const over = now.getHours() * 60 + now.getMinutes() >= read.to;
      return calendar.next(read, over ? daysAfter(now, 1) : now) ?? null;
    }),
    problems,
  };
}
