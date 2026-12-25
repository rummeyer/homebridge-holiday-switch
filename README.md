<h1 align="center">homebridge-holiday-switch</h1>

<p align="center">
  A switch in the Apple Home app that is <b>on while it is a public holiday</b> &mdash; for automations that should run only on holidays, or not on them.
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
Day as on any other Friday. This plugin adds the switch to ask.

- **More than 200 countries**, with the holidays of their states and regions
- **Calculated on your machine**, Easter included: no server, no account, nothing
  to update every year
- **Extra days** of your own, such as Christmas Eve
- **By hand as well**: switched on or off in the Home app, it stays that way
  until midnight

## Installation

Search for **Holiday Switch** under *Plugins* in the Homebridge UI and install
it, or:

```bash
npm install -g homebridge-holiday-switch
```

Then choose the **country**, and the **state** if it has holidays of its own.
The settings show the next holidays there.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-dark.png">
    <img src="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-light.png" alt="The plugin's settings: Germany and Baden-Württemberg chosen, two extra days, and the list of the next holidays" width="560">
  </picture>
</p>

## Automations

The switch turns on at midnight when a holiday begins and off at the midnight
after.

**At 9:00, only on a holiday** (or only when it is none), in the Home app:

1. Add an automation: **A Time of Day Occurs**, 9:00.
2. Where you pick the accessories, scroll down to **Convert to Shortcut**.
3. Remove what is there and add **If**. As its condition choose the switch
   **Public Holiday**, *is On* — or *is Off* for every other day.
4. Between **If** and **Otherwise**, add **Control Home** with what should
   happen.

In apps such as Eve or Controller the same is a condition of the automation.

**As soon as a holiday begins:** *An Accessory is Controlled*, **Public Holiday**
turns on. That is at midnight.

Automations need a home hub: a HomePod or an Apple TV.

## Settings

| | Default | |
| --- | --- | --- |
| `name` | `Public Holiday` | The name of the switch when it is first added |
| `country` | none | Its two-letter code, such as `DE` |
| `state` | none | The code of the state or province, such as `BW`. Without it, only the holidays of the whole country count. |
| `region` | none | The code of a region within the state, where it has holidays of its own |
| `extraDays` | none | Days that count as well: `12-24` for every year, `2027-05-07` for one |

```json
{
  "platform": "HolidaySwitch",
  "name": "Public Holiday",
  "country": "DE",
  "state": "BW",
  "extraDays": ["12-24", "12-31"]
}
```

What counts are full public holidays. Afternoons off, school holidays and days
such as Mother's Day do not; add them as extra days if you like.

## Troubleshooting

**It is on, or off, on the wrong day:** the day is that of the clock of the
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
