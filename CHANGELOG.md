# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [semantic versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-28

### Added

- A switch can be for several kinds of day: tick workdays, bridge days, weekends
  and public holidays as you like, for the day itself or the day before. Bridge
  days can so be left out of the workdays, or added to the days off. Switches set
  up before stay as they were.
- Extra days can be a range: `12-24 to 12-31` every year, or
  `2027-05-07 to 2027-05-14` once.

### Changed

- The settings page says at what time a switch is on next, and no longer names
  today when it is over for today.
- The log calls a bridge day one.

## [1.0.0] - 2026-12-25

The first stable version: what it does and its settings are those of 0.1.2, and
stay compatible from here on.

## [0.1.2] - 2026-12-25

### Added

- Switches that turn on and off at set times, on public holidays, on all days but
  those, on workdays, weekends, days off, bridge days, or the day before a day
  off or a workday. As many as wanted, each with its own name and times.
- The holidays of more than 200 countries, their states and regions.
- Extra days that count as holidays, every year or once, and a weekend of other
  days than Saturday and Sunday.
- Switched by hand, a switch stays that way until its next time or midnight.
- A settings page to set it all up, which shows the next holidays and when each
  switch is on next.
