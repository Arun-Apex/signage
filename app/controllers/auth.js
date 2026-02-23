'use strict';

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const { getJwtSecret } = require('../others/authz');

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

exports.login = async function(req, res) {
  try {
    const username = (req.body && req.body.username || '').trim();
    const password = (req.body && req.body.password || '');

    if (!username || !password) {
      return res.status(400).json({ ok: false, error: 'missing_username_or_password' });
    }

    const user = await User.findOne({ username }).exec();
    if (!user) return res.status(401).json({ ok: false, error: 'invalid_credentials' });
    if (user.status !== 'active') return res.status(403).json({ ok: false, error: 'user_disabled' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ ok: false, error: 'invalid_credentials' });

    const payload = {
      id: String(user._id),
      username: user.username,
      role: user.role,
      allowedHours: user.allowedHours,
      tokenVersion: user.tokenVersion
    };

    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '2h' });

    return res.json({ ok: true, token, user: sanitizeUser(user) });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'login_failed' });
  }
};

exports.changePassword = async function(req, res) {
  try {
    const userId = req.user && req.user.id;
    const oldPassword = (req.body && req.body.oldPassword) || '';
    const newPassword = (req.body && req.body.newPassword) || '';

    if (!userId) return res.status(401).json({ ok: false, error: 'unauthorized' });
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ ok: false, error: 'password_too_short_min_8' });
    }

    const user = await User.findById(userId).exec();
    if (!user) return res.status(401).json({ ok: false, error: 'user_not_found' });
    if (user.status !== 'active') return res.status(403).json({ ok: false, error: 'user_disabled' });

    // If forceChangePassword=true, allow change without oldPassword check (because temp password is already used to login)
    if (!user.forceChangePassword) {
      const ok = await bcrypt.compare(oldPassword, user.passwordHash);
      if (!ok) return res.status(401).json({ ok: false, error: 'invalid_old_password' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.forceChangePassword = false;
    user.tokenVersion += 1; // revoke previous tokens
    await user.save();

    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'change_password_failed' });
  }
};
