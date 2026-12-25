<p align="center">
  <img src="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/icon.png" alt="" width="120" height="120">
</p>

<h1 align="center">homebridge-holiday-switch</h1>

<p align="center">
  Switches for the Apple Home app that turn on at a set time on <b>public holidays</b>, <b>workdays</b>, <b>weekends</b>, <b>bridge days</b> or the evening before &mdash; for automations that should run only then.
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
Day as on any other Friday. This plugin adds switches that know them, and an
automation needs nothing more than "when this switch turns on".

- **More than 200 countries**, with the holidays of their states and regions
- **Calculated on your machine**, Easter included: no server, no account, nothing
  to update every year
- **Extra days** of your own, such as Christmas Eve
- **As many switches as you like**, each with its days, its name and its times

## Installation

Search for **Holiday Switch** under *Plugins* in the Homebridge UI and install
it, or:

```bash
npm install -g homebridge-holiday-switch
```

Then choose the **country**, and the **state** if it has holidays of its own.
The settings show the next holidays there, and when each switch is on next.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-dark.png">
    <img src="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-light.png" alt="The plugin's settings: a switch picked from the list by its name, with its days and times, Germany and Baden-Württemberg chosen, extra days, the weekend, and the list of the next holidays" width="560">
  </picture>
</p>

## The switches

| On | Which days |
| --- | --- |
| **Public holidays** | Holidays and your extra days |
| **No holiday** | All days but those, weekends included |
| **Workdays** | Monday to Friday, without holidays |
| **Weekends** | Saturday and Sunday, or the days you tick |
| **Days off** | Weekends and holidays |
| **Bridge days** | One workday between two days off, such as the Friday after Ascension Day |
| **Before a day off** | For the evening before: a Friday, or Christmas Eve |
| **Before a workday** | For the evening before: a Sunday, usually |

The first four are there to begin with, from 9:00 to 18:00. Pick one by its name
to change or delete it, or **+ Add** others — for the same days as well, at
other times.

## Automations

In the Home app, add an automation:

1. **An Accessory is Controlled**, choose the switch, **Turns On**.
2. Choose what should happen.

*Turns Off* works the same way, for what should happen at the second time.

Switched by hand, a switch stays that way until its next time, or midnight.
Automations need a home hub: a HomePod or an Apple TV.

## Settings

| | Default | |
| --- | --- | --- |
| `switches` | the first four above | The list of switches, see below |
| `country` | none | Its two-letter code, such as `DE` |
| `state` | none | The code of the state or province, such as `BW`. Without it, only the holidays of the whole country count. |
| `region` | none | The code of a region within the state, where it has holidays of its own |
| `extraDays` | none | Days that count as holidays too: `12-24` for every year, `2027-05-07` for one |
| `weekend` | `["saturday", "sunday"]` | The days of the weekend |

| For each switch | Default | |
| --- | --- | --- |
| `days` | | `holiday`, `noHoliday`, `workday`, `weekend`, `dayOff`, `bridgeDay`, `beforeDayOff` or `beforeWorkday` |
| `name` | that of its days | Its name in HomeKit when it is first added |
| `from`, `to` | `09:00`, `18:00` | When it is on. `to` must be the later one; `00:00` there is the end of the day. |
| `id` | the name | What HomeKit knows it by. The settings page gives each one its own, so it can be renamed. |

```json
{
  "platform": "HolidaySwitch",
  "name": "Holiday Switch",
  "country": "DE",
  "state": "BW",
  "extraDays": ["12-24", "12-31"],
  "switches": [
    { "days": "workday", "from": "06:30", "to": "08:00" },
    { "days": "dayOff", "name": "Lie-in", "from": "09:00", "to": "10:00" }
  ]
}
```

A switch that is on for the whole day does not turn off and on again between two
such days, so it starts an automation only on the first.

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
