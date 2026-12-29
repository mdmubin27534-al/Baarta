const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const COOKIE_NAME = 'bartaa_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SECRET_FILE = path.join(__dirname, '..', 'data', '.session-secret');

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const dataDir = path.dirname(SECRET_FILE);
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

const SESSION_SECRET = getSessionSecret();

/** Hash a plaintext password with a random 16-byte salt using scrypt. */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/** Verify a plaintext password against a stored salt:hash string. */
function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signPayload(payloadObj) {
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || typeof payload.uid !== 'string' || typeof payload.exp !== 'number') {
      return null;
    }
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function setSessionCookie(res, uid) {
  const token = signPayload({ uid, exp: Date.now() + SESSION_TTL_MS });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/'
  });
}

function getHomeForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'authority') return '/authority';
  return '/citizen';
}

function isApiRequest(req) {
  return req.path.startsWith('/api/') || (req.headers.accept || '').includes('application/json');
}

/**
 * Attach authenticated user from the signed HttpOnly session cookie.
 * Always re-reads the user record from the store so role changes take effect immediately.
 */
function createAuthMiddleware(getUserById) {
  function attachUser(req, res, next) {
    const cookies = parseCookies(req);
    const payload = verifyToken(cookies[COOKIE_NAME]);
    if (payload) {
      const user = getUserById(payload.uid);
      if (user) {
        req.user = {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone || '',
          district: user.district || '',
          role: user.role,
          createdAt: user.createdAt
        };
      }
    }
    res.locals.currentUser = req.user || null;
    next();
  }

  function requireAuth(req, res, next) {
    if (req.user) return next();
    if (isApiRequest(req)) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    return res.redirect('/signin');
  }

  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user) {
        if (isApiRequest(req)) {
          return res.status(401).json({ error: 'Authentication required.' });
        }
        return res.redirect('/signin');
      }
      if (!roles.includes(req.user.role)) {
        if (isApiRequest(req)) {
          return res.status(403).json({ error: 'You do not have permission to access this resource.' });
        }
        return res.redirect(getHomeForRole(req.user.role));
      }
      return next();
    };
  }

  return { attachUser, requireAuth, requireRole };
}

module.exports = {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  getHomeForRole,
  createAuthMiddleware
};
