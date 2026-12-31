import crypto from 'crypto';

/**
 * Verifies Telegram Mini App WebApp.initData using HMAC-SHA256 per Telegram spec.
 */
export function verifyTelegramInitData(initData, botToken, maxAgeSeconds = 86400) {
  if (!initData || !botToken) {
    return { valid: false, reason: 'MISSING_DATA' };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) {
    return { valid: false, reason: 'MISSING_HASH' };
  }

  const pairs = [];
  for (const [key, value] of params.entries()) {
    if (key !== 'hash') {
      pairs.push(`${key}=${value}`);
    }
  }
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const computedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const hashBuf = Buffer.from(hash, 'hex');
  const computedBuf = Buffer.from(computedHash, 'hex');
  if (hashBuf.length !== computedBuf.length || !crypto.timingSafeEqual(hashBuf, computedBuf)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  const authDate = Number(params.get('auth_date') || 0);
  if (maxAgeSeconds > 0 && authDate > 0) {
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec - authDate > maxAgeSeconds) {
      return { valid: false, reason: 'EXPIRED_INIT_DATA' };
    }
  }

  let user = null;
  const userRaw = params.get('user');
  if (userRaw) {
    try {
      user = JSON.parse(userRaw);
    } catch {
      return { valid: false, reason: 'INVALID_USER_JSON' };
    }
  }

  if (!user || !user.id) {
    return { valid: false, reason: 'MISSING_USER' };
  }

  return {
    valid: true,
    user: {
      id: String(user.id),
      username: user.username || '',
      name: [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Student',
      isTelegramVerified: true
    }
  };
}

function safeEqualString(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Resolves the caller identity from Telegram initData or browser guest header (if enabled).
 */
export function resolveRequestUser(req, config) {
  const initData = req.header('x-telegram-init-data') || '';
  if (initData && config.botToken) {
    const result = verifyTelegramInitData(initData, config.botToken);
    if (result.valid) {
      return result.user;
    }
  }

  if (config.devAllowBrowserVote) {
    const browserVoterId = (req.header('x-browser-voter-id') || '').trim();
    if (browserVoterId) {
      return {
        id: `browser:${browserVoterId.slice(0, 64)}`,
        username: 'web_guest',
        name: 'Campus Visitor',
        isTelegramVerified: false
      };
    }
  }

  return null;
}

/**
 * Checks whether the request is authorized as an event admin.
 */
export function isAdminRequest(req, user, config) {
  if (user?.isTelegramVerified && config.adminIds.has(String(user.id))) {
    return true;
  }

  const passcode = (req.header('x-admin-passcode') || '').trim();
  if (config.adminPasscode && safeEqualString(passcode, config.adminPasscode)) {
    return true;
  }

  return false;
}
