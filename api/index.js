import { loadConfig } from '../server/config.js';
import { createDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createBot } from '../server/bot.js';

let appPromise = null;

function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const config = loadConfig();
      const db = await createDatabase(config);
      const bot = createBot({ db, config });
      return createApp({ db, config, bot, enableWebhook: true });
    })();
  }
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  return app(req, res);
}
