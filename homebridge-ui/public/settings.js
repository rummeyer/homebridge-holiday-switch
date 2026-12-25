/**
 * The settings page's form: the two switches with their times, the country, the
 * state and region where they have holidays of their own, extra days, and the
 * next holidays that come of it.
 *
 * Changes go to Homebridge as they are made (`updatePluginConfig`) and are
 * saved with the Save button of the settings window.
 */
(function (root) {
  'use strict';

  const PLATFORM = 'HolidaySwitch';
  /** As DEFAULT_NAME and DEFAULT_SWITCHES in src/config.ts; a test keeps them the same. */
  const DEFAULT_NAME = 'Holiday Switch';
  const SWITCHES = {
    holiday: { name: 'Public Holiday', from: '09:00', to: '18:00' },
    noHoliday: { name: 'No Holiday', from: '09:00', to: '18:00' },
  };
  const TITLES = { holiday: 'Switch for holidays', noHoliday: 'Switch for all other days' };

  const css = `
  .hs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: .75rem 1rem; margin-bottom: 1.25rem; }
  .hs-grid select, .hs-grid input { width: 100%; }
  .hs-switch { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: .5rem 1rem; margin-bottom: 1.25rem; }
  .hs-switch input { width: 100%; }
  .hs-switch[hidden] { display: none; }
  @media (max-width: 30rem) { .hs-switch { grid-template-columns: 1fr 1fr; } .hs-switch > :first-child { grid-column: 1 / -1; } }
  /* Not Bootstrap's form-check: Homebridge's styles come after these and would move the box. */
  .hs-check { display: flex; align-items: center; gap: .5rem; margin-bottom: .5rem; }
  .hs-check .form-check-input { flex: none; width: 1.1rem; height: 1.1rem; margin: 0; }
  .hs-help { font-size: .78rem; line-height: 1.4; opacity: .65; margin-top: .2rem; }
  .hs-error { font-size: .78rem; color: #d64545; margin-bottom: .75rem; }
  .hs-title { margin-top: 1.25rem; font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; opacity: .65; margin-bottom: .5rem; }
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

  async function mount(container, { homebridge }) {
    const configs = await homebridge.getPluginConfig();
    if (!configs.length) {
      configs.push({ platform: PLATFORM, name: DEFAULT_NAME });
    }
    const config = configs[0];
    let pending;
    let asked = 0;

    const field = (id, label, input, help) => {
      input.id = id;
      const box = el('div', {}, el('label', { for: id, class: 'form-label' }, label), input);
      if (help) {
        box.append(el('div', { class: 'hs-help' }, help));
      }
      return box;
    };
    const country = el('select', { class: 'form-select' });
    const state = el('select', { class: 'form-select' });
    const region = el('select', { class: 'form-select' });
    const extra = el('input', { type: 'text', class: 'form-control', placeholder: '12-24, 12-31' });
    const stateField = field('hs-state', 'State', state, 'For holidays only this state has.');
    const regionField = field('hs-region', 'Region', region, 'For holidays only this region has.');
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
        problems.textContent = 'The holidays cannot be loaded. Close the settings and open them again.';
        problems.hidden = false;
        return;
      }
      fill(country, answer.countries, config.country, 'Choose…');
      fill(state, answer.states, config.state, 'None', stateField);
      fill(region, answer.regions, config.region, 'None', regionField);
      problems.replaceChildren(...answer.problems.map((problem) => el('div', {}, problem[0].toUpperCase() + problem.slice(1))));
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

    /** Sets a key, or removes it when there is nothing in it. */
    function set(key, value) {
      if (value.length) {
        config[key] = value;
      } else {
        delete config[key];
      }
    }

    // What lies within a place is no longer right in another.
    country.addEventListener('change', () => {
      set('country', country.value);
      delete config.state;
      delete config.region;
      changed();
    });
    state.addEventListener('change', () => {
      set('state', state.value);
      delete config.region;
      changed();
    });
    region.addEventListener('change', () => {
      set('region', region.value);
      changed();
    });
    extra.addEventListener('input', () => {
      set('extraDays', extra.value.split(/[\s,;]+/).filter(Boolean));
      changed(500);
    });

    /** A box to tick; *onTick* gets whether it is. */
    function tick(id, label, checked, onTick) {
      const input = el('input', { type: 'checkbox', class: 'form-check-input', id });
      input.checked = checked;
      input.addEventListener('change', () => {
        onTick(input.checked);
        changed();
      });
      return el('div', { class: 'hs-check' }, input, el('label', { for: id }, label));
    }

    /** A switch: whether there is one, its name and its times. Only what differs from the default is written. */
    function switchFields(kind) {
      const own = config[kind] && typeof config[kind] === 'object' ? config[kind] : {};
      const write = (key, value, fallback) => {
        if (value === '' || value === fallback) {
          delete own[key];
        } else {
          own[key] = value;
        }
        if (Object.keys(own).length) {
          config[kind] = own;
        } else {
          delete config[kind];
        }
      };
      const defaults = SWITCHES[kind];
      const input = (key, type) => {
        const box = el('input', { type, class: 'form-control', placeholder: defaults[key] });
        box.value = own[key] ?? (type === 'time' ? defaults[key] : '');
        box.addEventListener('input', () => {
          write(key, box.value.trim(), defaults[key]);
          changed(500);
        });
        return box;
      };
      const fields = el('div', { class: 'hs-switch' },
        field(`hs-${kind}-name`, 'Name', input('name', 'text')),
        field(`hs-${kind}-from`, 'On from', input('from', 'time')),
        field(`hs-${kind}-to`, 'To', input('to', 'time')));
      fields.hidden = own.enabled === false;
      return [tick(`hs-${kind}`, TITLES[kind], own.enabled !== false, (on) => {
        write('enabled', on, true);
        fields.hidden = !on;
      }), fields];
    }

    extra.value = Array.isArray(config.extraDays) ? config.extraDays.join(', ') : '';
    stateField.hidden = regionField.hidden = problems.hidden = next.hidden = true;
    container.replaceChildren(
      ...switchFields('holiday'), ...switchFields('noHoliday'),
      el('div', { class: 'hs-grid' },
        field('hs-country', 'Country', country), stateField, regionField,
        field('hs-extra', 'Extra days', extra, '12-24 for every year, 2027-05-07 for one.')),
      tick('hs-weekends', 'Weekends count as holidays', config.weekends === true, (on) => {
        if (on) {
          config.weekends = true;
        } else {
          delete config.weekends;
        }
      }),
      problems, next);
    await show();
    // A plugin set up anew can be saved as it is.
    await homebridge.updatePluginConfig(configs);
  }

  root.HolidaySettings = { mount, css, DEFAULT_NAME, SWITCHES };
})(window);
