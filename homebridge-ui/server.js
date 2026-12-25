/**
 * Backend for the plugin's settings page in the Homebridge UI: the places to
 * choose from, and the next holidays there.
 */
import { HomebridgePluginUiServer } from '@homebridge/plugin-ui-utils';

import { preview } from '../dist/preview.js';

class HolidaySwitchUiServer extends HomebridgePluginUiServer {
  constructor() {
    super();
    this.onRequest('/preview', (config) => preview(config ?? {}));
    this.ready();
  }
}

(() => new HolidaySwitchUiServer())();
