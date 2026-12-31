import 'dotenv/config';
import dns from 'node:dns';
import path from 'path';
import { fileURLToPath } from 'url';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export function loadConfig() {
  const adminIdsRaw = process.env.ADMIN_IDS || '';
  const adminIds = new Set(
    adminIdsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  return {
    rootDir,
    port: Number(process.env.PORT || 3000),
    nodeEnv: process.env.NODE_ENV || 'development',
    botToken: (process.env.BOT_TOKEN || '').trim(),
    miniAppUrl: (process.env.MINI_APP_URL || '').trim(),
    databaseUrl: (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim(),
    adminIds,
    adminPasscode: (process.env.ADMIN_PASSCODE || '').trim(),
    supportGroupId: (process.env.SUPPORT_GROUP_ID || '').trim(),
    devAllowBrowserVote:
      process.env.DEV_ALLOW_BROWSER_VOTE === undefined
        ? true
        : process.env.DEV_ALLOW_BROWSER_VOTE === 'true',
    dbPath: process.env.DB_PATH || path.join(rootDir, 'data', 'csa_welcome.sqlite'),
    uploadsDir: process.env.UPLOADS_DIR || path.join(rootDir, 'uploads'),
    distDir: path.join(rootDir, 'dist')
  };
}
