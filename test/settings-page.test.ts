/** The settings page, used as in the Homebridge UI, with the plugin's real answers. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { preview } from '../src/preview.ts';
import { page, settle } from './page.ts';

const PLATFORM = { platform: 'HolidaySwitch', name: 'Holiday Switch', switches: [{ id: 'a', days: 'workday' }] };
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

async function open(configs: object[] = [], request?: (path: string, config: any) => Promise<unknown>) {
  const { window, document, pass, run } = page('<!doctype html><html><body><div id="hs"></div></body></html>');
  const saved: any[] = [];
  run('homebridge-ui/public/settings.js');
  const box = document.getElementById('hs');
  await window.HolidaySettings.mount(box, { homebridge: {
    getPluginConfig: async () => structuredClone(configs),
    updatePluginConfig: async (config: object) => void saved.push(plain(config)),
    request: request ?? (async (path: string, config: any) => {
      assert.equal(path, '/preview');
      return preview(plain(config), new Date(2027, 11, 20));
    }),
  } });
  const field = (id: string) => document.getElementById(`hs-${id}`);
  const change = async (id: string, value: string, event: string) => {
    field(id).value = value;
    field(id).dispatchEvent(new window.Event(event, { bubbles: true }));
    await pass(600);
    await settle();
  };
  return {
    field, saved, pass,
    /** The fields of a switch: its days, name, from and to. */
    row: (index: number) => {
      const [name, from, to] = box.querySelectorAll('.hs-switch')[index].querySelectorAll('input');
      return { days: box.querySelectorAll('.hs-switch select')[index], name, from, to, help: box.querySelectorAll('.hs-switch .hs-help')[index].textContent };
    },
    async enter(input: any, value: string, event = 'input') {
      input.value = value;
      input.dispatchEvent(new window.Event(event, { bubbles: true }));
      await pass(600);
      await settle();
    },
    async press(button: any) { button.click(); await pass(10); },
    box,
    choose: (id: string, value: string) => change(id, value, 'change'),
    type: (id: string, value: string) => change(id, value, 'input'),
    shown: (id: string) => !field(id).parentElement.hidden,
    config: () => saved.at(-1)[0],
    error: () => { const line = box.querySelector('.hs-error'); return line.hidden ? '' : line.textContent; },
    days: () => [...box.querySelectorAll('dt')].map((dt: any) => `${dt.textContent} ${dt.nextSibling.textContent}`),
  };
}

test('set up anew: choose the country, then the state, and see the holidays', async () => {
  const form = await open();
  const switches = ['holiday', 'noHoliday', 'workday', 'weekend'].map((days) => ({ id: days, days }));
  assert.deepEqual(form.config(), { ...PLATFORM, switches });
  assert.ok(!form.shown('state') && !form.shown('region'));
  assert.deepEqual(form.days(), []);
  await form.choose('country', 'DE');
  assert.ok(form.shown('state') && !form.shown('region'));
  await form.choose('state', 'BW');
  assert.deepEqual(form.config(), { ...PLATFORM, switches, country: 'DE', state: 'BW' });
  assert.equal(form.days()[0], 'Sat, 25 Dec 2027 Christmas Day');
  assert.ok(form.days().includes('Thu, 6 Jan 2028 Epiphany'));
});

test('another country or state takes what lay within along', async () => {
  const form = await open([{ ...PLATFORM, country: 'DE', state: 'BY', region: 'A' }]);
  assert.equal(form.field('region').value, 'A');
  await form.choose('state', 'BW');
  assert.deepEqual(form.config(), { ...PLATFORM, country: 'DE', state: 'BW' });
  await form.choose('state', 'BY');
  await form.choose('region', 'A');
  assert.equal(form.config().region, 'A');
  await form.choose('country', 'JP');
  assert.deepEqual(form.config(), { ...PLATFORM, country: 'JP' });
  assert.ok(!form.shown('state'));
  await form.choose('country', '');
  assert.deepEqual(form.config(), PLATFORM);
});

test('extra days are typed in a row, and a wrong one is said', async () => {
  const form = await open([{ ...PLATFORM, country: 'de', state: 'bw', extraDays: ['12-24'], _bridge: { port: 1 } }]);
  assert.equal(form.field('country').value, 'DE', 'written by hand in small letters');
  assert.equal(form.field('state').value, 'BW');
  assert.equal(form.field('extra').value, '12-24');
  assert.equal(form.days()[0], 'Fri, 24 Dec 2027 Extra day');
  await form.type('extra', '12-24, 12-31; 24.12.');
  assert.deepEqual(form.config().extraDays, ['12-24', '12-31', '24.12.']);
  assert.match(form.error(), /24\.12\./);
  await form.type('extra', '');
  assert.equal('extraDays' in form.config(), false);
  assert.equal(form.error(), '');
  assert.deepEqual(form.config()._bridge, { port: 1 }, 'the rest stays');
});

test('a switch: its days, name and times; only what differs is written, and goes again', async () => {
  const form = await open([PLATFORM]);
  assert.equal(form.row(0).from.value, '09:00');
  assert.equal(form.row(0).name.placeholder, 'Workday');
  assert.equal(form.row(0).help, 'Next: Mon, 20 Dec 2027');
  await form.enter(form.row(0).days, 'weekend', 'change');
  assert.equal(form.row(0).name.placeholder, 'Weekend');
  assert.equal(form.row(0).help, 'Next: Sat, 25 Dec 2027');
  await form.enter(form.row(0).name, 'Lie-in');
  await form.enter(form.row(0).from, '10:30');
  await form.enter(form.row(0).to, '00:00');
  assert.deepEqual(form.config().switches, [{ id: 'a', days: 'weekend', name: 'Lie-in', from: '10:30', to: '00:00' }]);
  await form.enter(form.row(0).to, '08:00');
  assert.match(form.error(), /Left out: the switch "Lie-in"/);
  assert.equal(form.row(0).help, 'Not on');
  await form.enter(form.row(0).name, ' ');
  await form.enter(form.row(0).from, '09:00');
  await form.enter(form.row(0).to, '');
  assert.deepEqual(form.config().switches, [{ id: 'a', days: 'weekend' }]);
});

test('switches are added and deleted, each with an id of its own', async () => {
  const form = await open([{ ...PLATFORM, switches: [{ id: 'a', days: 'workday', name: 'Up' }, null, { days: 'odd' }] }]);
  assert.equal(form.row(1).days.value, '');
  const add = [...form.box.querySelectorAll('button')].find((button: any) => button.textContent === '+ Add');
  await form.press(add);
  await form.press(add);
  const ids = form.config().switches.slice(2).map(({ id }: any) => id);
  assert.match(ids.join(' '), /^\w{4,8} \w{4,8}$/);
  assert.notEqual(ids[0], ids[1]);
  await form.press(form.box.querySelectorAll('.hs-switch button')[1]);
  assert.deepEqual(form.config().switches.map(({ days }: any) => days), ['workday', 'holiday', 'holiday']);
  assert.equal(form.box.querySelectorAll('.hs-switch').length, 3);
});

test('the weekend is ticked, and not written when it is the usual one', async () => {
  const form = await open([PLATFORM]);
  assert.deepEqual([form.field('friday').checked, form.field('sunday').checked], [false, true]);
  await form.press(form.field('friday'));
  await form.press(form.field('sunday'));
  assert.deepEqual(form.config().weekend, ['friday', 'saturday']);
  await form.press(form.field('friday'));
  await form.press(form.field('sunday'));
  assert.equal('weekend' in form.config(), false);
  const other = await open([{ ...PLATFORM, weekend: ['friday'] }]);
  assert.deepEqual([other.field('friday').checked, other.field('sunday').checked], [true, false]);
});

test('an answer that comes late does not replace a newer one, and none is said', async () => {
  const waiting: ((value: unknown) => void)[] = [];
  let direct = true;
  const form = await open([{ ...PLATFORM, country: 'DE' }], async (_path, config) => {
    const answer = preview(plain(config), new Date(2027, 11, 20));
    return direct ? answer : new Promise((resolve) => waiting.push(() => resolve(answer)));
  });
  direct = false;
  await form.choose('state', 'BY');
  await form.choose('state', 'BW');
  waiting[1]!(0);
  await settle();
  waiting[0]!(0);
  await settle();
  assert.equal(form.field('state').value, 'BW');
  assert.ok(!form.shown('region'));

  const silent = await open([PLATFORM], async () => { throw new Error('gone'); });
  assert.match(silent.error(), /cannot be loaded/);
});
