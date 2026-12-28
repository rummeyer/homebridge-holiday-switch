<p align="center">
  <img src="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/icon.png" alt="" width="120" height="120">
</p>

<h1 align="center">homebridge-holiday-switch</h1>

<p align="center">
  Switches for the Apple Home app that turn on at a set time on <b>public holidays</b>, <b>workdays</b>, <b>weekends</b>, <b>bridge days</b> or the evening before &mdash; for automations that should run only then.
</p>

<p align="center">
  <a href="https://github.com/homebridge/homebridge/wiki/Verified-Plugins"><img src="https://img.shields.io/badge/homebridge-verified-blueviolet?color=%23491F59" alt="verified by Homebridge"></a>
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

**Why this exists:** on Christmas morning my coffee machine turned on at **7:00**.
On weekends it waits until 10:00, and on a holiday it should do the same. But
Christmas Day was a Friday, and HomeKit knows weekdays, not holidays: to it, that
was a morning like any other.

This plugin adds switches that know the calendar. Each turns on at a time you
set, on the days you choose, and off again later. An automation needs nothing
more than *when this switch turns on*: no shortcut, no conditions.

- **The holidays of more than 200 countries**, with those of their states and
  regions
- **Not only holidays:** workdays, weekends, bridge days, and the evening before
  a day off
- **As many switches as you like**, each with the kinds of day you tick, its name and its times
- **Extra days** of your own, such as Christmas Eve or a week of leave
- **Calculated on your machine**, Easter included: no server, no account, nothing
  to update every year

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-dark.png">
    <img src="https://raw.githubusercontent.com/rummeyer/homebridge-holiday-switch/main/docs/settings-light.png" alt="The plugin's settings: a switch picked from the list by its name, with its days and times, Germany and Baden-Württemberg chosen, extra days, the weekend, and the list of the next holidays" width="560">
  </picture>
</p>

## Contents

- [In the Home app](#in-the-home-app)
- [Requirements](#requirements)
- [Installation](#installation)
- [Setting up](#setting-up)
- [Settings](#settings)
- [How it works](#how-it-works)
- [Troubleshooting](#troubleshooting)
- [More plugins](#more-plugins)
- [Support](#support)
- [Licence](#licence)

## In the Home app

Each switch is a tile of its own. It is on from its first time to its second on
these days:

| On | Which days |
| --- | --- |
| **Workdays** | Monday to Friday, without holidays and bridge days |
| **Bridge days** | One workday between two days off, such as the Friday after Ascension Day |
| **Weekends** | Saturday and Sunday, or the days you tick, without holidays |
| **Public holidays** | Holidays and your extra days, also at the weekend |

Every day is exactly one of these, and a switch is for as many of them as you
tick: weekends and public holidays for all days off, bridge days as well if you
take them.

**The day before** turns it on a day earlier, for the evening before: with
weekends and public holidays ticked, that is a Friday, or the day before
Christmas.

There are four switches to begin with, from 9:00 to 18:00: Public Holiday, No
Holiday, Workday and Weekend.

**Switched by hand**, a switch stays that way until its next time, or midnight,
also when Homebridge restarts in between.

### An automation

1. In the Home app, add an automation: **An Accessory is Controlled**.
2. Choose the switch, then **Turns On**.
3. Choose what should happen.

*Turns Off* works the same way, for what should happen at the second time.
Automations need a home hub: a HomePod or an Apple TV.

### Ideas for automations

- *When Workday turns on, at 7:00* — turn on the coffee machine.
- *When Day Off turns on, at 10:00* — turn it on later, on weekends and holidays
  alike.
- *When Before a Day Off turns on, at 20:00* — dim the lights for a film.
- *When Before a Workday turns on, at 22:00* — turn off the television.
- *When Bridge Day turns on* — keep the heating down in the office.

**Sleeping in on bridge days too?** Untick bridge days for the switch that turns
the coffee machine on early, and tick them for the one that does so later. For a
week of leave, add it to the extra days.

## Requirements

- **Homebridge 2** and **Node.js 22.18, 24 or 26**
- The right time zone on the machine Homebridge runs on

## Installation

Search for **Holiday Switch** under *Plugins* in the Homebridge UI and install
it, or:

```bash
npm install -g homebridge-holiday-switch
```

It can run as a **child bridge**: the plugin's bridge settings in the Homebridge
UI, or `"_bridge"` in config.json.

## Setting up

**1. The place.** Open the plugin's settings and choose the **country**, and the
**state** if it has holidays of its own. The next holidays there are listed
below.

**2. The switches.** Pick one by its name to change it: its name, the days to tick,
and from when to when it is on. Below you see when it is on next. **+ Add** adds
one, for the same days as another too, at other times. **Delete** what you do not
need.

**3. The Home app.** Save and restart Homebridge, or the child bridge. A child
bridge is added to the Home app once, with its QR code from the Homebridge UI.

## Settings

| | Default | |
| --- | --- | --- |
| `switches` | the four above | The list of switches, see below |
| `country` | none | Its two-letter code, such as `DE` |
| `state` | none | The code of the state or province, such as `BW`. Without it, only the holidays of the whole country count. |
| `region` | none | The code of a region within the state, where it has holidays of its own |
| `extraDays` | none | Days that count as holidays too: `12-24` for every year, `2027-05-07` for one. Several in a row: `12-24 to 12-31`, or `2027-05-07 to 2027-05-14` |
| `weekend` | `["saturday", "sunday"]` | The days of the weekend |

| For each switch | Default | |
| --- | --- | --- |
| `days` | | A list of `workday`, `bridgeDay`, `weekend` and `holiday` |
| `before` | `false` | `true` for the day before those |
| `name` | that of its days | Its name in HomeKit when it is first added |
| `from`, `to` | `09:00`, `18:00` | When it is on. `to` must be the later one; `00:00` there is the end of the day. |
| `id` | the name | What HomeKit knows it by. The settings page gives each one its own, so it can be renamed. |

```json
{
  "platform": "HolidaySwitch",
  "name": "Holiday Switch",
  "country": "DE",
  "state": "BW",
  "extraDays": ["12-24 to 12-31"],
  "switches": [
    { "days": ["workday"], "from": "07:00", "to": "08:00" },
    { "days": ["bridgeDay", "weekend", "holiday"], "name": "Lie-in", "from": "10:00", "to": "11:00" }
  ]
}
```

Settings from 1.0 with a single kind, such as `"days": "dayOff"`, go on working as
they did.

What counts are full public holidays. Afternoons off, school holidays and days
such as Mother's Day do not; add them as extra days if you like.

## How it works

**The holidays** come from [date-holidays](https://github.com/commenthol/date-holidays),
which knows the rules, not only dates: Good Friday is two days before Easter, a
British holiday on a Sunday moves to a weekday. The plugin works them out for
the year itself and asks no server.

**The day** is that of the clock of the machine. A holiday counts for the whole
day; one that begins at sunset, as in Israel, counts on the day after.

**The time** is looked at every full minute, so a switch turns on at 9:00 sharp.
If Homebridge starts within a switch's times, it is on at once. In the nights the
clocks change, it turns on once, as in any other.

## Troubleshooting

**A switch turns on at the wrong time or day**: both are those of the clock of
the machine Homebridge runs on. Check its time zone.

**A holiday is missing or wrong**: is the state set? If so, it can be corrected
for everyone at [date-holidays](https://github.com/commenthol/date-holidays/issues).
Until then, an extra day helps.

**An automation does not run**: did the switch turn on? The log says so, as in
`Workday: on`. If it did, is there a home hub, and is the automation enabled?

**An automation runs only on the first of several days**: the switch is on from
`00:00` to `00:00`, and so does not turn on again on the second. Give it other
times.

**A switch never turns on**: the log says what was left out of the settings, and
why. Until that is put right, the switch stays in the Home app with its
automations, but off.

## More plugins

- [**Appliance Monitor**](https://github.com/rummeyer/homebridge-appliance-monitor)
  — a washing machine, dryer or coffee machine on a smart plug
- [**Connection Monitor**](https://github.com/rummeyer/homebridge-connection-monitor)
  — whether the router, the internet or a phone answers, and how fast
- [**Raspberry Monitor**](https://github.com/rummeyer/homebridge-raspberry-monitor)
  — a Raspberry Pi: temperature, fan, load and storage
- [**Synology Monitor**](https://github.com/rummeyer/homebridge-synology-monitor)
  — a Synology NAS: power, temperature, storage health and updates
- [**Toniebox 2**](https://github.com/rummeyer/homebridge-toniebox2)
  — a Toniebox 2: volume, chapters, bedtime and alarm

## Support

Questions and bugs: [GitHub issues](https://github.com/rummeyer/homebridge-holiday-switch/issues).

When something does not work, the log lines of the plugin help most.

If the plugin is useful to you, you can support its development:

<p>
  <a href="https://buymeacoffee.com/rummeyer"><img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buymeacoffee&logoColor=000" alt="Buy Me a Coffee"></a>
</p>

The Homebridge UI shows the same link behind the plugin's **Donate** button.

## Licence

MIT. The holidays come from date-holidays (ISC, its data CC BY-SA 4.0).
