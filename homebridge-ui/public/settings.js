/**
 * The settings page's form: the switches with their days and times, the
 * country, the state and region where they have holidays of their own, extra
 * days, the weekend, and the next holidays that come of it.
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
  /** Each kind of day: how it is chosen, and the name of its switch. */
  const KINDS = {
    holiday: ['Public holidays', 'Public Holiday'],
    noHoliday: ['No holiday', 'No Holiday'],
    workday: ['Workdays', 'Workday'],
    weekend: ['Weekends', 'Weekend'],
    dayOff: ['Days off', 'Day Off'],
    bridgeDay: ['Bridge days', 'Bridge Day'],
    beforeDayOff: ['Before a day off', 'Before a Day Off'],
    beforeWorkday: ['Before a workday', 'Before a Workday'],
  };
  const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  const css = `
  .hs-title { font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; opacity: .65; margin: 1.5rem 0 .5rem; }
  .hs-title.hs-first { margin-top: 0; }
  .hs-switch { display: grid; grid-template-columns: 1.4fr 1.3fr .9fr .9fr auto; gap: .25rem .75rem; align-items: end; margin-bottom: .9rem; }
  .hs-switch label { font-size: .78rem; opacity: .65; margin-bottom: .15rem; }
  .hs-switch .form-control, .hs-switch .form-select { width: 100%; }
  .hs-switch .hs-help { grid-column: 1 / -1; margin: 0; }
  @media (max-width: 36rem) {
    .hs-switch { grid-template-columns: 1fr 1fr auto; padding-bottom: .75rem; border-bottom: 1px solid rgba(128, 128, 128, .3); }
    .hs-switch > .hs-wide { grid-column: 1 / -1; }
  }
  .hs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: .75rem 1rem; }
  .hs-grid .form-select, .hs-grid .form-control { width: 100%; }
  .hs-week { display: flex; flex-wrap: wrap; gap: .5rem 1rem; }
  /* Not Bootstrap's form-check: Homebridge's styles come after these and would move the box. */
  .hs-check { display: flex; align-items: center; gap: .4rem; }
  .hs-check .form-check-input { flex: none; width: 1.1rem; height: 1.1rem; margin: 0; }
  .hs-help { font-size: .78rem; line-height: 1.4; opacity: .65; margin-top: .2rem; }
  .hs-error { font-size: .78rem; color: #d64545; margin-top: 1rem; }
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
    let pending;
    let asked = 0;
    let ids = 0;

    function field(label, input, help) {
      input.id ||= `hs-${++ids}`;
      const box = el('div', {}, el('label', { for: input.id, class: 'form-label' }, label), input);
      if (help) {
        box.append(el('div', { class: 'hs-help' }, help));
      }
      return box;
    }

    const list = el('div');
    const country = el('select', { class: 'form-select', id: 'hs-country' });
    const state = el('select', { class: 'form-select', id: 'hs-state' });
    const region = el('select', { class: 'form-select', id: 'hs-region' });
    const extra = el('input', { type: 'text', class: 'form-control', placeholder: '12-24, 12-31', id: 'hs-extra' });
    const stateField = field('State', state, 'For holidays only this state has.');
    const regionField = field('Region', region, 'For holidays only this region has.');
    const problems = el('div', { class: 'hs-error' });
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
      [...list.children].forEach((row, index) => {
        const day = answer.switches[index];
        row.querySelector('.hs-help').textContent = day ? `Next: ${written(day)}` : 'Not on';
      });
      problems.replaceChildren(...answer.problems.map((problem) => el('div', {}, `Left out: ${problem}`)));
      problems.hidden = !answer.problems.length;
      days.replaceChildren(...answer.next.flatMap((holiday) => [el('dt', {}, written(holiday.day)), el('dd', {}, holiday.name)]));
      next.hidden = !answer.next.length;
    }

    function changed(wait = 0) {
      clearTimeout(pending);
      pending = setTimeout(() => {
        homebridge.updatePluginConfig(configs);
        show();
      }, wait);
    }

    /** A switch's row: its days, its name, its times. */
    function row(own) {
      const kind = el('select', { class: 'form-select' }, ...Object.entries(KINDS).map(([key, [label]]) => el('option', { value: key }, label)));
      kind.value = own.days;
      const name = el('input', { type: 'text', class: 'form-control' });
      name.value = own.name ?? '';
      const suggest = () => { name.placeholder = KINDS[own.days]?.[1] ?? ''; };
      suggest();
      kind.addEventListener('change', () => {
        own.days = kind.value;
        suggest();
        changed();
      });
      name.addEventListener('input', () => {
        set(own, 'name', name.value.trim());
        changed(500);
      });
      const time = (key) => {
        const input = el('input', { type: 'time', class: 'form-control' });
        input.value = own[key] ?? DEFAULTS[key];
        input.addEventListener('input', () => {
          set(own, key, input.value, DEFAULTS[key]);
          changed(500);
        });
        return input;
      };
      const remove = el('button', { type: 'button', class: 'btn btn-outline-danger', title: 'Delete', 'aria-label': 'Delete' }, '✕');
      const wide = field('On', kind);
      wide.className = 'hs-wide';
      const nameField = field('Name', name);
      nameField.className = 'hs-wide';
      const element = el('div', { class: 'hs-switch' },
        wide, nameField, field('From', time('from')), field('To', time('to')), remove, el('div', { class: 'hs-help' }));
      remove.addEventListener('click', () => {
        config.switches.splice(config.switches.indexOf(own), 1);
        element.remove();
        changed();
      });
      return element;
    }

    const add = el('button', { type: 'button', class: 'btn btn-outline-primary btn-sm' }, '+ Add');
    add.addEventListener('click', () => {
      // An id of its own, so it stays the same switch in HomeKit under another name.
      const own = { id: Math.random().toString(36).slice(2, 10), days: 'holiday' };
      config.switches.push(own);
      list.append(row(own));
      changed();
    });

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
      set(config, 'extraDays', extra.value.split(/[\s,;]+/).filter(Boolean));
      changed(500);
    });

    extra.value = Array.isArray(config.extraDays) ? config.extraDays.join(', ') : '';
    stateField.hidden = regionField.hidden = problems.hidden = next.hidden = true;
    list.append(...config.switches.map(row));
    container.replaceChildren(
      el('div', { class: 'hs-title hs-first' }, 'Switches'), list, add,
      el('div', { class: 'hs-title' }, 'Holidays'),
      el('div', { class: 'hs-grid' },
        field('Country', country), stateField, regionField,
        field('Extra days', extra, '12-24 for every year, 2027-05-07 for one.')),
      el('div', { class: 'hs-title' }, 'Weekend'), week(),
      problems, next);
    await show();
    // A plugin set up anew can be saved as it is.
    await homebridge.updatePluginConfig(configs);
  }

  root.HolidaySettings = { mount, css, DEFAULTS, DEFAULT_SWITCHES, DEFAULT_WEEKEND, KINDS };
})(window);
