import { loadConfig } from './config.js';
import { createDatabase } from './db.js';
import { createApp } from './app.js';
import { createBot } from './bot.js';

const config = loadConfig();
const db = await createDatabase(config);

if (db.driver === 'neon') {
  console.log('🐘 Connected to Neon Serverless Postgres.');
} else {
  console.log('💾 DATABASE_URL not set — using local SQLite fallback.');
}

const app = createApp({ db, config });

const server = app.listen(config.port, () => {
  console.log(`🚀 CSA Welcome Hub API & Mini App listening on http://localhost:${config.port}`);
});

const bot = createBot({ db, config });
if (bot) {
  bot.start({
    onStart: (botInfo) => {
      console.log(`🤖 Telegram Bot @${botInfo.username} started (long polling).`);
    }
  });
} else {
  console.log('ℹ️ BOT_TOKEN not configured yet — running Web/Mini App server only.');
}

function shutdown() {
  console.log('Shutting down gracefully...');
  if (bot) {
    bot.stop();
  }
  server.close(async () => {
    await db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
