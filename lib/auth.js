'use strict';

const crypto = require('node:crypto');

const ADMIN_COOKIE = 'ss_admin_session';
const STUDENT_COOKIE = 'ss_student_id';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// Simple in-memory rate limiter for login attempts (per IP)
const loginAttempts = new Map();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 1000 * 60 * 15;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  const candidate = crypto.scryptSync(password, salt, 64);
  const actual = Buffer.from(hexHash, 'hex');
  if (candidate.length !== actual.length) return false;
  return crypto.timingSafeEqual(candidate, actual);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setCookie(res, name, value, { maxAgeSec, httpOnly = true, secure = false, sameSite = 'Lax', path = '/' } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (maxAgeSec !== undefined) parts.push(`Max-Age=${Math.floor(maxAgeSec)}`);
  if (httpOnly) parts.push('HttpOnly');
  if (secure) parts.push('Secure');
  const header = parts.join('; ');
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [header]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, header]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), header]);
  }
}

function clearCookie(res, name, { secure = false } = {}) {
  setCookie(res, name, '', { maxAgeSec: 0, httpOnly: true, secure, sameSite: 'Lax', path: '/' });
}

function checkLoginRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    return { allowed: true };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    const retrySec = Math.ceil((entry.firstAt + WINDOW_MS - now) / 1000);
    return { allowed: false, retrySec };
  }
  return { allowed: true };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogins(ip) {
  loginAttempts.delete(ip);
}

function createAuthHelpers(db, { secureCookies = false } = {}) {
  function createSession(adminId) {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
    db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(
      tokenHash,
      adminId,
      expiresAt
    );
    return { rawToken, expiresAt };
  }

  function getAdminFromRequest(req) {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[ADMIN_COOKIE];
    if (!rawToken) return null;
    const tokenHash = hashToken(rawToken);
    const row = db
      .prepare(
        `SELECT a.id, a.name, a.email, a.created_at, s.expires_at
         FROM sessions s
         JOIN admins a ON a.id = s.admin_id
         WHERE s.token_hash = ? AND s.expires_at > ?`
      )
      .get(tokenHash, new Date().toISOString());
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      createdAt: row.created_at,
      tokenHash,
    };
  }

  function requireAdmin(req, res, next) {
    const admin = getAdminFromRequest(req);
    if (!admin) {
      return res.status(401).json({ error: 'Instructor authentication required.' });
    }
    req.admin = admin;
    next();
  }

  function ensureStudentToken(req, res) {
    const cookies = parseCookies(req.headers.cookie);
    const existing = cookies[STUDENT_COOKIE];
    if (existing && /^[a-zA-Z0-9_-]{16,80}$/.test(existing)) {
      return existing;
    }
    const token = crypto.randomBytes(24).toString('base64url');
    setCookie(res, STUDENT_COOKIE, token, {
      maxAgeSec: 60 * 60 * 24 * 365,
      httpOnly: true,
      secure: secureCookies,
      sameSite: 'Lax',
    });
    return token;
  }

  function getStudentToken(req) {
    const cookies = parseCookies(req.headers.cookie);
    const existing = cookies[STUDENT_COOKIE];
    if (existing && /^[a-zA-Z0-9_-]{16,80}$/.test(existing)) {
      return existing;
    }
    return null;
  }

  function issueAdminCookie(res, rawToken) {
    setCookie(res, ADMIN_COOKIE, rawToken, {
      maxAgeSec: SESSION_TTL_MS / 1000,
      httpOnly: true,
      secure: secureCookies,
      sameSite: 'Lax',
    });
  }

  function revokeAdminCookie(req, res) {
    const admin = getAdminFromRequest(req);
    if (admin) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(admin.tokenHash);
    }
    clearCookie(res, ADMIN_COOKIE, { secure: secureCookies });
  }

  return {
    createSession,
    getAdminFromRequest,
    requireAdmin,
    ensureStudentToken,
    getStudentToken,
    issueAdminCookie,
    revokeAdminCookie,
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  hashToken,
  checkLoginRateLimit,
  recordFailedLogin,
  clearFailedLogins,
  createAuthHelpers,
};
