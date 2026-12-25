<h1 align="center">homebridge-holiday-switch</h1>

<p align="center">
  Two switches for the Apple Home app: one turns on at a set time <b>on public holidays</b>, the other <b>on all other days</b> &mdash; for automations that should run only on holidays, or not on them.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/homebridge-holiday-switch"><img src="https://img.shields.io/npm/v/homebridge-holiday-switch?label=npm" alt="npm"></a>
  <a href="https://www.npmjs.com/package/homebridge-holiday-switch"><img src="https://img.shields.io/npm/dt/homebridge-holiday-switch" alt="Downloads"></a>
  <a href="https://github.com/rummeyer/homebridge-holiday-switch/actions/workflows/build.yml"><img src="https://github.com/rummeyer/homebridge-holiday-switch/actions/workflows/build.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/rummeyer/homebridge-holiday-switch/blob/main/LICENSE"><img src="https://img.shields.io/badge/licence-MIT-blue" alt="Licence"></a>
  <img src="https://img.shields.io/badge/homebridge-%E2%89%A5%202.0.0-purple" alt="Homebridge 2.0.0+">
  <img src="https://img.shields.io/badge/node-22%20%7C%2024%20%7C%2026-green" alt="Node 22, 24 or 26">
</p>

<p align="center">
  <a href="https://buymeacoffee.com/rummeyer"><img src="https://img.shields.io/badge/donate-Buy%20Me%20a%20Coffee-yellow" alt="Buy Me a Coffee"></a>
</p>

---

HomeKit knows weekdays, but no holidays: the blinds go up at 6:30 on Christmas
Day as on any other Friday. This plugin adds two switches that know them, and an
automation needs nothing more than "when this switch turns on".

- **More than 200 countries**, with the holidays of their states and regions
- **Calculated on your machine**, Easter included: no server, no account, nothing
  to update every year
- **Extra days** of your own, such as Christmas Eve
- **Weekends** count as holidays, if you like

## Installation

Search for **Holiday Switch** under *Plugins* in the Homebridge UI and install
it, or:

```bash
npm install -g homebridge-holiday-switch
```

Then set the times, choose the **country**, and the **state** if it has holidays of its own.
The settings show the next holidays there.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-dark.png">
    <img src="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-light.png" alt="The plugin's settings: the two switches with their times, Germany and Baden-Württemberg chosen, extra days, and the list of the next holidays" width="560">
  </picture>
</p>

## Automations

| Switch | On |
| --- | --- |
| **Public Holiday** | on holidays, from 9:00 to 18:00 |
| **No Holiday** | on all other days, from 9:00 to 18:00 |

Each has times of its own in the settings. In the Home app, add an automation:

1. **An Accessory is Controlled**, choose the switch, **Turns On**.
2. Choose what should happen.

*Turns Off* works the same way, for what should happen at the second time.

Switched by hand, a switch stays that way until its next time, or midnight.
Automations need a home hub: a HomePod or an Apple TV.

## Settings

| | Default | |
| --- | --- | --- |
| `holiday` | on, 09:00 to 18:00 | The switch for holidays: `enabled`, `name`, `from`, `to` |
| `noHoliday` | on, 09:00 to 18:00 | The switch for all other days, the same way |
| `country` | none | Its two-letter code, such as `DE` |
| `state` | none | The code of the state or province, such as `BW`. Without it, only the holidays of the whole country count. |
| `region` | none | The code of a region within the state, where it has holidays of its own |
| `extraDays` | none | Days that count as well: `12-24` for every year, `2027-05-07` for one |
| `weekends` | `false` | Saturday and Sunday count as holidays |

The name of a switch is the one it is first added with. `to` must be later than
`from`; `00:00` there is the end of the day. A switch that is on for the whole
day does not turn off and on again between two such days.

```json
{
  "platform": "HolidaySwitch",
  "name": "Holiday Switch",
  "holiday": { "from": "09:00", "to": "10:00" },
  "noHoliday": { "from": "06:30", "to": "08:00" },
  "country": "DE",
  "state": "BW",
  "extraDays": ["12-24", "12-31"]
}
```

What counts are full public holidays. Afternoons off, school holidays and days
such as Mother's Day do not; add them as extra days if you like.

## Troubleshooting

**A switch turns on at the wrong time or day:** both are those of the clock of the
machine Homebridge runs on. Check its time zone.

**A holiday is missing or wrong:** is the state set? The holidays come from
[date-holidays](https://github.com/commenthol/date-holidays), where they can be
corrected for everyone. Until then, an extra day helps.

## Support

Questions and bugs: [GitHub issues](https://github.com/rummeyer/homebridge-holiday-switch/issues).

If the plugin is useful to you, you can support its development:

<p>
  <a href="https://buymeacoffee.com/rummeyer"><img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buymeacoffee&logoColor=000" alt="Buy Me a Coffee"></a>
</p>

## Licence

MIT. The holidays come from date-holidays (ISC, its data CC BY-SA 4.0).
