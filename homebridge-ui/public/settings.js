/**
 * The settings page's form: one switch at a time, picked by its name from a
 * list, with its days and times; below it, for all of them, the country, the
 * state and region where they have holidays of their own, extra days, the
 * weekend, and the next holidays that come of it.
 *
 * Changes go to Homebridge as they are made (`updatePluginConfig`) and are
 * saved with the Save button of the settings window. Only what differs from
 * the default is written.
 */
(function (root) {
  'use strict';

  const PLATFORM = 'HolidaySwitch';
  /** As in src/config.ts; a test keeps them the same. */
  const DEFAULTS = { name: 'Holiday Switch', from: '09:00', to: '18:00' };
  const DEFAULT_SWITCHES = [
    { id: 'holiday', days: 'holiday' },
    { id: 'noHoliday', days: 'noHoliday' },
    { id: 'workday', days: 'workday' },
    { id: 'weekend', days: 'weekend' },
  ];
  const DEFAULT_WEEKEND = ['saturday', 'sunday'];
  /** The types of day to tick; every day is one of them. */
  const TYPES = { workday: 'Workdays', bridgeDay: 'Bridge days', weekend: 'Weekends', holiday: 'Public holidays' };
  /** What could be chosen before there were types to tick: the name of its switch, what it ticks, and whether the day before. */
  const KINDS = {
    holiday: ['Public Holiday', ['holiday'], false],
    noHoliday: ['No Holiday', ['workday', 'bridgeDay', 'weekend'], false],
    workday: ['Workday', ['workday', 'bridgeDay'], false],
    weekend: ['Weekend', ['weekend'], false],
    dayOff: ['Day Off', ['weekend', 'holiday'], false],
    bridgeDay: ['Bridge Day', ['bridgeDay'], false],
    beforeDayOff: ['Before a Day Off', ['weekend', 'holiday'], true],
    beforeWorkday: ['Before a Workday', ['workday', 'bridgeDay'], true],
  };
  const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  const css = `
  .hs-title { font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; opacity: .65; margin: 1.5rem 0 .5rem; }
  .hs-title.hs-first { margin-top: 0; }
  .hs-bar { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin-bottom: 1rem; }
  .hs-bar select { width: 14rem; max-width: 100%; }
  .hs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: .75rem 1rem; }
  .hs-grid.hs-switch { grid-template-columns: 1fr 1fr; }
  .hs-grid .form-select, .hs-grid .form-control { width: 100%; }
  .hs-wide { grid-column: 1 / -1; }
  .hs-ticks { display: grid; gap: .35rem; }
  .hs-week { display: flex; flex-wrap: wrap; gap: .5rem 1rem; }
  /* Not Bootstrap's form-check: Homebridge's styles come after these and would move the box. */
  .hs-check { display: flex; align-items: center; gap: .4rem; }
  .hs-check .form-check-input { flex: none; width: 1.1rem; height: 1.1rem; margin: 0; }
  .hs-help { font-size: .78rem; line-height: 1.4; opacity: .65; margin-top: .2rem; }
  .hs-error { font-size: .78rem; color: #d64545; margin-top: .2rem; }
  .hs-problems { margin-top: 1rem; }
  .hs-days { display: grid; grid-template-columns: max-content 1fr; gap: .25rem 1.25rem; font-size: .9rem; margin: 0; }
  .hs-days dt { font-weight: normal; opacity: .65; font-variant-numeric: tabular-nums; }
  .hs-days dd { margin: 0; }
  `;

  function el(tag, attributes = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      element.setAttribute(key, value);
    }
    element.append(...children);
    return element;
  }

  /** "2027-12-25" as "Sat, 25 Dec 2027". */
  const written = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });

  const capital = (text) => text[0].toUpperCase() + text.slice(1);

  /** Sets a key, or removes it when there is nothing in it or only the default. */
  function set(object, key, value, fallback) {
    if (!value.length || value === fallback) {
      delete object[key];
    } else {
      object[key] = value;
    }
  }

  /** The types ticked for a switch, and whether it is for the day before. */
  function ticked(own) {
    if (Array.isArray(own.days)) {
      return { types: Object.keys(TYPES).filter((type) => own.days.includes(type)), before: own.before === true };
    }
    const [, types, before] = KINDS[own.days] ?? ['', [], false];
    return { types, before: before || own.before === true };
  }

  /** What a switch is called without a name of its own; as nameOf in src/config.ts. */
  function standard(own) {
    if (!Array.isArray(own.days)) {
      return KINDS[own.days]?.[0] ?? 'Switch';
    }
    const { types, before } = ticked(own);
    const has = (type) => types.includes(type);
    if (!types.length) {
      return 'Switch';
    }
    if (types.length === 4) {
      return 'Every Day';
    }
    if (types.length === 3 && !has('holiday') && !before) {
      return 'No Holiday';
    }
    const parts = [
      ...(has('workday') ? ['Workday'] : has('bridgeDay') ? ['Bridge Day'] : []),
      ...(has('weekend') && has('holiday') ? ['Day Off'] : has('weekend') ? ['Weekend'] : has('holiday') ? ['Public Holiday'] : []),
    ];
    return `${before ? 'Before a ' : ''}${parts.join(' or ')}`;
  }

  /** "12-24, 12-27 to 12-30" as a list; a space parts days as well as a comma. */
  const extraDays = (text) => text.replace(/\s+to\s+/gi, '_').split(/[\s,;]+/).filter(Boolean).map((day) => day.replaceAll('_', ' to '));

  /**
   * Makes `button` ask "SURE?" on the first click and run `onSure` on a second
   * one within five seconds — on the button rather than with confirm(), which
   * the settings window's frame may not be allowed to show.
   */
  function askTwice(button, onSure) {
    const label = button.textContent;
    let armed = null;
    button.addEventListener('click', () => {
      if (!armed) {
        button.textContent = 'SURE?';
        button.classList.replace('btn-outline-danger', 'btn-danger');
        armed = setTimeout(() => {
          armed = null;
          button.textContent = label;
          button.classList.replace('btn-danger', 'btn-outline-danger');
        }, 5000);
        return;
      }
      clearTimeout(armed);
      onSure();
    });
    return button;
  }

  async function mount(container, { homebridge }) {
    const configs = await homebridge.getPluginConfig();
    if (!configs.length) {
      configs.push({ platform: PLATFORM, name: DEFAULTS.name });
    }
    const config = configs[0];
    // Without a list the plugin has these, so the page has them too.
    config.switches = Array.isArray(config.switches)
      ? config.switches.filter((each) => each && typeof each === 'object')
      : DEFAULT_SWITCHES.map((each) => ({ ...each }));
    const newId = () => Math.random().toString(36).slice(2, 10);
    for (const own of config.switches) {
      // Without an id HomeKit knows it by its name: kept as its id, so it can be renamed.
      own.id ||= own.name || (ticked(own).types.length ? standard(own) : newId());
      for (const key of ['from', 'to']) {
        // The plugin takes 9:00 as well, a time field does not.
        if (/^\d:/.test(own[key])) {
          own[key] = `0${own[key]}`;
        }
      }
    }
    if (Array.isArray(config.weekend)) {
      config.weekend = config.weekend.map((day) => String(day).trim().toLowerCase());
    }
    let pending;
    let asked = 0;
    let selected = config.switches.length ? 0 : -1;
    /** For each switch the next day it is on, as last answered. */
    let nextOn = [];

    function field(label, input, help) {
      const box = el('div', {}, el('label', { for: input.id, class: 'form-label' }, label), input);
      if (help) {
        box.append(el('div', { class: 'hs-help' }, help));
      }
      return box;
    }

    const switches = el('div');
    const country = el('select', { class: 'form-select', id: 'hs-country' });
    const state = el('select', { class: 'form-select', id: 'hs-state' });
    const region = el('select', { class: 'form-select', id: 'hs-region' });
    const extra = el('input', { type: 'text', class: 'form-control', placeholder: '12-24, 12-31', id: 'hs-extra' });
    const stateField = field('State', state, 'For holidays only this state has.');
    const regionField = field('Region', region, 'For holidays only this region has.');
    const problems = el('div', { class: 'hs-error hs-problems' });
    const days = el('dl', { class: 'hs-days' });
    const next = el('div', {}, el('div', { class: 'hs-title' }, 'Next holidays'), days);

    /** Fills a list with *choices*, by name; an empty list hides its field. */
    function fill(select, choices, chosen, none, box) {
      const entries = Object.entries(choices).sort(([, a], [, b]) => a.localeCompare(b));
      select.replaceChildren(el('option', { value: '' }, none), ...entries.map(([code, text]) => el('option', { value: code }, text)));
      select.value = String(chosen ?? '').toUpperCase();
      if (select.selectedIndex < 0) {
        select.value = '';
      }
      if (box) {
        box.hidden = !entries.length;
      }
    }

    /** Asks the plugin what the settings mean; only the latest answer counts. */
    async function show() {
      const number = ++asked;
      let answer;
      try {
        answer = await homebridge.request('/preview', config);
      } catch (error) {
        answer = undefined;
      }
      if (number !== asked) {
        return;
      }
      if (!answer) {
        problems.replaceChildren('The holidays cannot be loaded. Close the settings and open them again.');
        problems.hidden = false;
        return;
      }
      fill(country, answer.countries, config.country, 'Choose…');
      fill(state, answer.states, config.state, 'None', stateField);
      fill(region, answer.regions, config.region, 'None', regionField);
      nextOn = answer.switches;
      showNext();
      problems.replaceChildren(...answer.problems.map((problem) => el('div', {}, `Left out: ${problem}`)));
      problems.hidden = !answer.problems.length;
      days.replaceChildren(...answer.next.flatMap((holiday) => [el('dt', {}, written(holiday.day)), el('dd', {}, holiday.to ? `Extra days, to ${written(holiday.to)}` : holiday.name)]));
      next.hidden = !answer.next.length;
    }

    /** Hands the change to Homebridge at once, as Save may be next, and shows what comes of it after a moment. */
    function changed(wait = 0) {
      homebridge.updatePluginConfig(configs);
      clearTimeout(pending);
      pending = setTimeout(show, wait);
    }

    const nameOf = (own) => own.name || standard(own);

    /** Gives a switch the name of its days, with a number if another has it. */
    function nameByDays(own) {
      const names = new Set(config.switches.filter((other) => other !== own).map(nameOf));
      let name = standard(own);
      for (let n = 2; names.has(name); n++) {
        name = `${standard(own)} ${n}`;
      }
      set(own, 'name', name, standard(own));
    }

    /** Whether the name is still the one given by its days. */
    const namedByDays = (own) => !own.name || new RegExp(`^${standard(own)}( \\d+)?$`).test(own.name);

    /** Says under the switch when it is on next. */
    function showNext() {
      const line = switches.querySelector('.hs-next');
      if (line) {
        line.textContent = nextOn[selected] ? `Next: ${written(nextOn[selected])}, ${config.switches[selected].from ?? DEFAULTS.from}` : 'Not on in the next year.';
      }
    }

    function renderSwitches() {
      switches.replaceChildren(bar(), selected >= 0
        ? switchForm(config.switches[selected])
        : el('p', { class: 'text-muted' }, 'No switch yet. Add one for the days you want.'));
      showNext();
    }

    function bar() {
      const list = el('select', { class: 'form-select', 'aria-label': 'Switch', id: 'hs-list' },
        ...config.switches.map((own, index) => el('option', { value: index }, nameOf(own))));
      list.value = String(selected);
      list.addEventListener('change', () => {
        selected = Number(list.value);
        renderSwitches();
      });
      const add = el('button', { type: 'button', class: 'btn btn-primary' }, '+ Add');
      add.addEventListener('click', () => {
        // An id of its own, so it stays the same switch in HomeKit under another name.
        const own = { id: newId(), days: ['holiday'] };
        config.switches.push(own);
        nameByDays(own);
        selected = config.switches.length - 1;
        changed();
        renderSwitches();
        container.querySelector('#hs-name').focus();
      });
      const remove = askTwice(el('button', { type: 'button', class: 'btn btn-outline-danger' }, 'Delete'), () => {
        config.switches.splice(selected, 1);
        nextOn.splice(selected, 1);
        selected = config.switches.length ? 0 : -1;
        changed();
        renderSwitches();
      });
      remove.disabled = selected < 0;
      return el('div', { class: 'hs-bar' }, ...(config.switches.length ? [list] : []), add, remove);
    }

    /** The switch picked: its name, its days, its times. */
    function switchForm(own) {
      const name = el('input', { type: 'text', class: 'form-control', id: 'hs-name' });
      const now = ticked(own);
      const choice = (type, id, label, checked, group = {}) => {
        const input = el('input', { type, class: 'form-check-input', id, ...group });
        input.checked = checked;
        input.addEventListener('change', setDays);
        return [input, el('div', { class: 'hs-check' }, input, el('label', { for: id }, label))];
      };
      const types = Object.entries(TYPES).map(([type, label]) => [type, ...choice('checkbox', `hs-on-${type}`, label, now.types.includes(type))]);
      const [, onDayRow] = choice('radio', 'hs-that-day', 'On the day', !now.before, { name: 'hs-when' });
      const [dayBefore, dayBeforeRow] = choice('radio', 'hs-day-before', 'The day before', now.before, { name: 'hs-when' });
      const nameError = el('div', { class: 'hs-error' });
      nameError.textContent = 'Another switch has this name.';
      const showClash = () => {
        nameError.hidden = !config.switches.some((other) => other !== own && nameOf(other) === nameOf(own));
      };
      /** Shows the name in the list too. */
      const showName = () => {
        name.placeholder = standard(own);
        container.querySelector(`#hs-list option[value="${selected}"]`).textContent = nameOf(own);
        showClash();
      };
      name.addEventListener('input', () => {
        set(own, 'name', name.value.trim());
        showName();
        changed(500);
      });
      function setDays() {
        const follow = namedByDays(own);
        own.days = types.filter(([, input]) => input.checked).map(([type]) => type);
        if (dayBefore.checked) {
          own.before = true;
        } else {
          delete own.before;
        }
        if (follow) {
          nameByDays(own);
          name.value = own.name ?? '';
        }
        showName();
        changed();
      }
      const time = (key) => {
        const input = el('input', { type: 'time', class: 'form-control', id: `hs-${key}` });
        input.value = own[key] ?? DEFAULTS[key];
        input.addEventListener('input', () => {
          set(own, key, input.value, DEFAULTS[key]);
          changed(500);
        });
        return input;
      };
      name.value = own.name ?? '';
      const nameField = field('Name', name);
      nameField.append(nameError);
      nameField.classList.add('hs-wide');
      const group = (label, ...rows) => el('div', { role: 'group', 'aria-label': label }, el('div', { class: 'form-label' }, label), ...rows);
      const onField = group('On', el('div', { class: 'hs-ticks' }, ...types.map(([, , row]) => row)));
      const whenField = group('When', el('div', { class: 'hs-ticks' }, onDayRow, dayBeforeRow));
      const about = el('div', { class: 'hs-help hs-wide' }, 'A bridge day is a workday between two days off. A holiday at the weekend is a public holiday.');
      name.placeholder = standard(own);
      showClash();
      return el('div', { class: 'hs-grid hs-switch' }, nameField, onField, whenField, about,
        field('From', time('from')), field('To', time('to')), el('div', { class: 'hs-help hs-next hs-wide' }));
    }

    /** The days of the weekend, to tick. */
    function week() {
      const boxes = WEEK.map((day) => {
        const input = el('input', { type: 'checkbox', class: 'form-check-input', id: `hs-${day}` });
        input.checked = (Array.isArray(config.weekend) ? config.weekend : DEFAULT_WEEKEND).includes(day);
        input.addEventListener('change', () => {
          const weekend = WEEK.filter((_, index) => boxes[index].checked);
          if (weekend.join() === DEFAULT_WEEKEND.join()) {
            delete config.weekend;
          } else {
            config.weekend = weekend;
          }
          changed();
        });
        return input;
      });
      return el('div', { class: 'hs-week' }, ...boxes.map((input, index) =>
        el('div', { class: 'hs-check' }, input, el('label', { for: input.id }, capital(WEEK[index]).slice(0, 3)))));
    }

    // What lies within a place is no longer right in another.
    country.addEventListener('change', () => {
      set(config, 'country', country.value);
      delete config.state;
      delete config.region;
      changed();
    });
    state.addEventListener('change', () => {
      set(config, 'state', state.value);
      delete config.region;
      changed();
    });
    region.addEventListener('change', () => {
      set(config, 'region', region.value);
      changed();
    });
    extra.addEventListener('input', () => {
      set(config, 'extraDays', extraDays(extra.value));
      changed(500);
    });

    extra.value = Array.isArray(config.extraDays) ? config.extraDays.join(', ') : '';
    stateField.hidden = regionField.hidden = problems.hidden = next.hidden = true;
    renderSwitches();
    container.replaceChildren(
      el('div', { class: 'hs-title hs-first' }, 'Switches'), switches,
      el('div', { class: 'hs-title' }, 'Holidays'),
      el('div', { class: 'hs-grid' },
        field('Country', country), stateField, regionField,
        field('Extra days', extra, '12-24 for every year, 2027-05-07 for one, 12-24 to 12-31 for several.')),
      el('div', { class: 'hs-title' }, 'Weekend'), week(),
      problems, next);
    await show();
    // A plugin set up anew can be saved as it is.
    await homebridge.updatePluginConfig(configs);
  }

  root.HolidaySettings = { mount, css, DEFAULTS, DEFAULT_SWITCHES, DEFAULT_WEEKEND, TYPES, KINDS, ticked, standard };
})(window);
