'use strict';

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

let User;
try {
  User = require('../models/user');
} catch (e) {
  User = null;
}

function getJwtSecret() {
  return process.env.JWT_SECRET || process.env.PISIGNAGE_JWT_SECRET || 'CHANGE_ME_IN_ENV';
}

function parseBearer(req) {
  const h = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!h) return null;
  const m = String(h).match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

function requireJwt(req, res, next) {
  const token = parseBearer(req);
  if (!token) return res.status(401).json({ ok: false, error: 'missing_bearer_token' });

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = decoded;
    return next();
  } catch (e) {
    return res.status(401).json({ ok: false, error: 'invalid_or_expired_token' });
  }
}

// Optional helper: if Bearer token exists, attach user but don't block.
function attachJwtUser(req, _res, next) {
  const token = parseBearer(req);
  if (!token) return next();
  try {
    req.user = jwt.verify(token, getJwtSecret());
  } catch (e) {
    // ignore
  }
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.user && req.user.role;
    if (!role || roles.indexOf(role) === -1) {
      return res.status(403).json({ ok: false, error: 'forbidden' });
    }
    return next();
  };
}

// Ensures user is active (immediate revoke effect).
async function requireActiveUser(req, res, next) {
  try {
    if (!User) return res.status(500).json({ ok: false, error: 'user_model_missing' });
    const id = req.user && (req.user.id || req.user._id);
    if (!id) return res.status(401).json({ ok: false, error: 'invalid_token_payload' });
    const u = await User.findById(id).lean();
    if (!u) return res.status(401).json({ ok: false, error: 'user_not_found' });
    if (u.status !== 'active') return res.status(403).json({ ok: false, error: 'user_disabled' });
    req.userDb = u;
    return next();
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'active_user_check_failed' });
  }
}

function requireTimeWindow({ startHHMM = '00:00', endHHMM = '23:59', tz = 'Asia/Bangkok' } = {}) {
  return (req, res, next) => {
    // If token includes allowedHours, use it; else use provided defaults.
    const ah = (req.user && req.user.allowedHours) || { start: startHHMM, end: endHHMM };
    const start = ah.start || startHHMM;
    const end = ah.end || endHHMM;

    const nowHHMM = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date()); // "HH:MM"

    if (nowHHMM < start || nowHHMM > end) {
      return res.status(403).json({ ok: false, error: 'outside_allowed_hours' });
    }
    return next();
  };
}

module.exports = {
  requireJwt,
  attachJwtUser,
  requireRole,
  requireActiveUser,
  requireTimeWindow,
  getJwtSecret
};
