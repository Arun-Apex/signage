'use strict';

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/user');

function sanitizeUser(u) {
  return {
    id: u._id,
    username: u.username,
    email: u.email || '',
    role: u.role,
    status: u.status,
    allowedHours: u.allowedHours,
    forceChangePassword: !!u.forceChangePassword,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt
  };
}

function randomPassword(len = 12) {
  // URL-safe-ish temp password
  return crypto.randomBytes(Math.ceil(len * 0.75)).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, len);
}

exports.list = async function(req, res) {
  try {
    const users = await User.find({}).sort({ createdAt: -1 }).lean();
    return res.json({ ok: true, users: users.map(sanitizeUser) });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'list_users_failed' });
  }
};

exports.create = async function(req, res) {
  try {
    const username = (req.body && req.body.username || '').trim();
    const email = (req.body && req.body.email || '').trim();
    const role = (req.body && req.body.role) || 'viewer';
    const allowedHours = (req.body && req.body.allowedHours) || undefined;
    const tempPassword = (req.body && req.body.tempPassword) || randomPassword(12);

    if (!username) return res.status(400).json({ ok: false, error: 'missing_username' });
    if (!['superadmin','admin','operator','viewer'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'invalid_role' });
    }
    if (tempPassword.length < 8) return res.status(400).json({ ok: false, error: 'temp_password_too_short_min_8' });

    const exists = await User.findOne({ username }).lean();
    if (exists) return res.status(409).json({ ok: false, error: 'username_exists' });

    const user = new User({
      username,
      email,
      role,
      status: 'active',
      allowedHours: allowedHours || { start: '00:00', end: '23:59' },
      passwordHash: await bcrypt.hash(tempPassword, 10),
      forceChangePassword: true
    });

    await user.save();

    // Return tempPassword ONCE, so superadmin can share out-of-band.
    return res.json({ ok: true, user: sanitizeUser(user), tempPassword });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'create_user_failed' });
  }
};

exports.disable = async function(req, res) {
  try {
    const id = req.params.id;
    const user = await User.findById(id).exec();
    if (!user) return res.status(404).json({ ok: false, error: 'user_not_found' });

    user.status = 'disabled';
    user.tokenVersion += 1; // revoke tokens
    await user.save();

    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'disable_user_failed' });
  }
};

exports.enable = async function(req, res) {
  try {
    const id = req.params.id;
    const user = await User.findById(id).exec();
    if (!user) return res.status(404).json({ ok: false, error: 'user_not_found' });

    user.status = 'active';
    await user.save();

    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'enable_user_failed' });
  }
};

exports.setRole = async function(req, res) {
  try {
    const id = req.params.id;
    const role = (req.body && req.body.role) || '';
    if (!['superadmin','admin','operator','viewer'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'invalid_role' });
    }
    const user = await User.findById(id).exec();
    if (!user) return res.status(404).json({ ok: false, error: 'user_not_found' });

    user.role = role;
    user.tokenVersion += 1; // revoke tokens
    await user.save();

    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'set_role_failed' });
  }
};

exports.resetPassword = async function(req, res) {
  try {
    const id = req.params.id;
    const tempPassword = (req.body && req.body.tempPassword) || randomPassword(12);
    if (tempPassword.length < 8) return res.status(400).json({ ok: false, error: 'temp_password_too_short_min_8' });

    const user = await User.findById(id).exec();
    if (!user) return res.status(404).json({ ok: false, error: 'user_not_found' });

    user.passwordHash = await bcrypt.hash(tempPassword, 10);
    user.forceChangePassword = true;
    user.tokenVersion += 1; // revoke tokens
    await user.save();

    return res.json({ ok: true, user: sanitizeUser(user), tempPassword });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'reset_password_failed' });
  }
};
