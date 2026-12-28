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
    async press(button: any) { button.click(); await pass(10); },
    button: (text: string) => [...box.querySelectorAll('button')].find((button: any) => button.textContent === text),
    names: () => [...box.querySelectorAll('#hs-list option')].map((option: any) => option.textContent),
    nextOn: () => box.querySelector('.hs-next').textContent,
    box,
    /** Ticks exactly these types of day. */
    async tick(...types: string[]) {
      for (const type of ['workday', 'bridgeDay', 'weekend', 'holiday']) {
        if (field(`on-${type}`).checked !== types.includes(type)) {
          field(`on-${type}`).click();
        }
      }
      await pass(10);
    },
    ticked: () => ['workday', 'bridgeDay', 'weekend', 'holiday'].filter((type) => field(`on-${type}`).checked),
    choose: (id: string, value: string) => change(id, value, 'change'),
    type: (id: string, value: string) => change(id, value, 'input'),
    shown: (id: string) => !field(id).parentElement.hidden,
    config: () => saved.at(-1)[0],
    error: () => { const line = box.querySelector('.hs-problems'); return line.hidden ? '' : line.textContent; },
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

test('a place written by hand that there is not is shown as none, and said', async () => {
  const form = await open([{ ...PLATFORM, country: 'DE', state: 'ZZ' }]);
  assert.deepEqual([form.field('country').value, form.field('state').value], ['DE', '']);
  assert.match(form.error(), /Left out: no state "ZZ"/);
  const nowhere = await open([{ ...PLATFORM, country: 'XX' }]);
  assert.equal(nowhere.field('country').value, '');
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

test('a switch: its name, days and times; only what differs is written, and goes again', async () => {
  const form = await open([PLATFORM]);
  assert.deepEqual([form.names(), form.field('from').value, form.nextOn()], [['Workday'], '09:00', 'Next: Mon, 20 Dec 2027, 09:00']);
  assert.deepEqual(form.ticked(), ['workday', 'bridgeDay'], 'as it was before there were types to tick');
  await form.tick('weekend');
  assert.deepEqual([form.names(), form.field('name').placeholder, form.nextOn()], [['Weekend'], 'Weekend', 'Next: Sat, 25 Dec 2027, 09:00']);
  await form.type('name', 'Lie-in');
  await form.type('from', '10:30');
  await form.type('to', '00:00');
  assert.deepEqual(form.names(), ['Lie-in']);
  assert.deepEqual(form.config().switches, [{ id: 'a', days: ['weekend'], name: 'Lie-in', from: '10:30', to: '00:00' }]);
  await form.tick('weekend', 'holiday');
  assert.deepEqual(form.names(), ['Lie-in'], 'a name of its own stays');
  await form.type('to', '08:00');
  assert.match(form.error(), /Left out: the switch "Lie-in"/);
  assert.equal(form.nextOn(), 'Not on in the next year.');
  await form.type('name', ' ');
  await form.type('from', '09:00');
  await form.type('to', '');
  assert.deepEqual(form.config().switches, [{ id: 'a', days: ['weekend', 'holiday'] }]);
  assert.deepEqual(form.names(), ['Day Off']);
});

test('each change is handed on at once, as Save may be next', async () => {
  const form = await open([PLATFORM]);
  const input = form.field('from');
  input.value = '06:30';
  input.dispatchEvent(new (input.ownerDocument.defaultView.Event)('input', { bubbles: true }));
  assert.equal(form.config().switches[0].from, '06:30');
});

test('what was written by hand is shown as the plugin takes it', async () => {
  const form = await open([{ ...PLATFORM, weekend: ['Friday', ' saturday'], switches: [{ days: 'dayOff', name: 'Lie-in', from: '9:30' }, { days: 'workday' }] }]);
  assert.equal(form.field('from').value, '09:30');
  assert.deepEqual([form.field('friday').checked, form.field('saturday').checked], [true, true]);
  await form.type('name', 'Sleep in');
  assert.deepEqual(form.config().switches, [
    { id: 'Lie-in', days: 'dayOff', name: 'Sleep in', from: '09:30' }, { id: 'Workday', days: 'workday' },
  ], 'renamed, HomeKit knows it as before');
});

test('switches are picked by name', async () => {
  const form = await open([{ ...PLATFORM, switches: [{ id: 'a', days: 'workday', name: 'Up', from: '06:30' }, null, { days: 'odd' }, { id: 'c', days: 'weekend' }] }]);
  assert.deepEqual(form.names(), ['Up', 'Switch', 'Weekend']);
  assert.equal(form.field('from').value, '06:30');
  await form.choose('list', '2');
  assert.deepEqual([form.ticked(), form.field('from').value, form.nextOn()], [['weekend'], '09:00', 'Next: Sat, 25 Dec 2027, 09:00']);
  await form.type('from', '10:00');
  assert.deepEqual(form.config().switches[2], { id: 'c', days: 'weekend', from: '10:00' });
  const clash = () => !form.field('name').parentElement.querySelector('.hs-error').hidden;
  assert.ok(!clash());
  await form.type('name', 'Up');
  assert.ok(clash());
  await form.choose('list', '1');
  await form.choose('list', '2');
  assert.ok(clash(), 'said when it is picked again');
});

test('one more is added with a name not taken, which follows its days, and deleted when asked twice', async () => {
  const form = await open([PLATFORM]);
  await form.press(form.button('+ Add'));
  await form.press(form.button('+ Add'));
  assert.deepEqual(form.names(), ['Workday', 'Public Holiday', 'Public Holiday 2']);
  assert.equal(form.field('list').value, '2', 'and is the one shown');
  await form.tick('workday');
  assert.deepEqual(form.names(), ['Workday', 'Public Holiday', 'Workday 2']);
  await form.tick('bridgeDay');
  const [, one, two] = form.config().switches;
  assert.match(`${one.id} ${two.id}`, /^\w{4,8} \w{4,8}$/);
  assert.notEqual(one.id, two.id);
  assert.deepEqual({ ...two, id: '' }, { id: '', days: ['bridgeDay'] }, 'its usual name is not written');

  await form.press(form.button('Delete'));
  assert.equal(form.names().length, 3);
  await form.pass(5000);
  assert.equal(form.button('SURE?'), undefined, 'forgotten after a while');
  for (let left = 3; left > 0; left--) {
    await form.press(form.button('Delete'));
    await form.press(form.button('SURE?'));
    assert.equal(form.names().length, left - 1);
  }
  assert.deepEqual(form.config().switches, []);
  assert.equal(form.button('Delete').disabled, true);
  assert.match(form.box.textContent, /No switch yet/);
  await form.press(form.button('+ Add'));
  assert.deepEqual(form.names(), ['Public Holiday']);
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

test('the day before is chosen, and shown for a switch from before', async () => {
  const form = await open([{ ...PLATFORM, country: 'DE', switches: [{ id: 'a', days: 'beforeDayOff' }, { id: 'b', days: ['bridgeDay', 'holiday'] }] }]);
  assert.deepEqual([form.ticked(), form.field('day-before').checked, form.names()], [['weekend', 'holiday'], true, ['Before a Day Off', 'Bridge Day or Public Holiday']]);
  assert.deepEqual(form.config().switches[0], { id: 'a', days: 'beforeDayOff' }, 'not written anew until it is changed');
  await form.press(form.field('that-day'));
  assert.deepEqual(form.config().switches[0], { id: 'a', days: ['weekend', 'holiday'] });
  await form.press(form.field('day-before'));
  assert.deepEqual(form.config().switches[0], { id: 'a', days: ['weekend', 'holiday'], before: true });
  assert.equal(form.nextOn(), 'Next: Fri, 24 Dec 2027, 09:00');
  await form.choose('list', '1');
  assert.deepEqual([form.ticked(), form.field('that-day').checked], [['bridgeDay', 'holiday'], true]);
});

test('with nothing ticked the switch is left out and said, until something is', async () => {
  const form = await open([PLATFORM]);
  await form.tick();
  assert.match(form.error(), /at least one kind of day/);
  assert.deepEqual([form.names(), form.nextOn()], [['Switch'], 'Not on in the next year.']);
  await form.tick('workday', 'bridgeDay', 'weekend', 'holiday');
  assert.deepEqual([form.names(), form.error()], [['Every Day'], '']);
});

test('a range of extra days is typed with "to"', async () => {
  const form = await open([PLATFORM]);
  await form.type('extra', '12-24, 2027-12-27 to 2027-12-28; 12-31 01-02');
  assert.deepEqual(form.config().extraDays, ['12-24', '2027-12-27 to 2027-12-28', '12-31', '01-02']);
  assert.equal(form.error(), '');
  assert.deepEqual(form.days().slice(0, 4), ['Fri, 24 Dec 2027 Extra day', 'Mon, 27 Dec 2027 Extra days, to Tue, 28 Dec 2027', 'Fri, 31 Dec 2027 Extra day', 'Sun, 2 Jan 2028 Extra day']);
});
