/**
 * The settings page's form: the country, the state and region where they have
 * holidays of their own, extra days, and the next holidays that come of it.
 *
 * Changes go to Homebridge as they are made (`updatePluginConfig`) and are
 * saved with the Save button of the settings window.
 */
(function (root) {
  'use strict';

  const PLATFORM = 'HolidaySwitch';
  /** As DEFAULT_NAME in src/config.ts; a test keeps them the same. */
  const DEFAULT_NAME = 'Public Holiday';

  const css = `
  .hs-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: .75rem 1rem; margin-bottom: 1.25rem; }
  .hs-grid select, .hs-grid input { width: 100%; }
  .hs-help { font-size: .78rem; line-height: 1.4; opacity: .65; margin-top: .2rem; }
  .hs-error { font-size: .78rem; color: #d64545; margin-bottom: .75rem; }
  .hs-title { font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; opacity: .65; margin-bottom: .5rem; }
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
    const name = el('input', { type: 'text', class: 'form-control', placeholder: DEFAULT_NAME });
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
      problems.textContent = answer.problems.map((problem) => `Left out: ${problem}`).join('; ');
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
    name.addEventListener('input', () => {
      config.name = name.value.trim() || DEFAULT_NAME;
      changed(500);
    });

    extra.value = Array.isArray(config.extraDays) ? config.extraDays.join(', ') : '';
    name.value = config.name === DEFAULT_NAME ? '' : config.name ?? '';
    stateField.hidden = regionField.hidden = problems.hidden = next.hidden = true;
    container.replaceChildren(
      el('div', { class: 'hs-grid' },
        field('hs-country', 'Country', country), stateField, regionField),
      el('div', { class: 'hs-grid' },
        field('hs-extra', 'Extra days', extra, '12-24 for every year, 2027-05-07 for one.'),
        field('hs-name', 'Name', name, 'Of the switch when it is first added.')),
      problems, next);
    await show();
    // A plugin set up anew can be saved as it is.
    await homebridge.updatePluginConfig(configs);
  }

  root.HolidaySettings = { mount, css, DEFAULT_NAME };
})(window);
