/** The settings page as it is shipped: its document, and its server as the Homebridge UI starts it. */
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { preview } from '../src/preview.ts';
import { file, page, settle } from './page.ts';

test('the server answers with the preview, also for a plugin without settings', { timeout: 20_000 }, async () => {
  const server = fork(file('homebridge-ui/server.js'), { silent: true });
  try {
    const answers: any[] = [];
    server.on('message', (message) => void answers.push(message));
    const answer = async (action: string) => {
      for (;;) {
        const found = answers.findIndex((each) => each.action === action);
        if (found >= 0) {
          return answers.splice(found, 1)[0].payload;
        }
        await once(server, 'message');
      }
    };
    await answer('ready');
    const ask = async (body?: object) => {
      server.send({ action: 'request', requestId: '1', path: '/preview', body });
      const { success, data } = await answer('response');
      assert.equal(success, true);
      return data;
    };
    const config = { country: 'DE', state: 'BW', switches: [{ days: 'noHoliday' }] };
    const given = await ask(config);
    assert.equal(given.states.BW, 'Baden-Württemberg');
    assert.equal(given.next.length, 12);
    assert.match(given.switches[0], /^\d{4}-\d\d-\d\d$/);
    assert.deepEqual((await ask()).next, []);
  } finally {
    server.kill();
  }
});

test('the document hides the generated form and draws its own', async () => {
  const html = readFileSync(file('homebridge-ui/public/index.html'), 'utf8');
  const { window, document, run } = page(`<!doctype html><html><head></head><body>${html}</body></html>`);
  let hidden = 0;
  window.homebridge = {
    hideSchemaForm: () => void hidden++,
    getPluginConfig: async () => [],
    updatePluginConfig: async () => undefined,
    request: async (_path: string, config: object) => preview(JSON.parse(JSON.stringify(config))),
  };
  assert.equal(document.querySelector('script').getAttribute('src'), 'settings.js');
  run('homebridge-ui/public/settings.js');
  window.eval([...document.querySelectorAll('script')].at(-1).textContent);
  for (let turn = 0; turn < 5; turn++) {
    await settle();
  }
  assert.equal(hidden, 1);
  assert.ok(document.querySelector('#hs-settings #hs-country option[value="DE"]'));
  assert.match(document.head.querySelector('style').textContent, /\.hs-bar/);
});
