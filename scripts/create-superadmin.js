'use strict';

const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const config = require(path.join(process.cwd(), '/config/config'));
const User = require(path.join(process.cwd(), '/app/models/user'));

async function main() {
  const username = (process.env.BOOTSTRAP_SUPERADMIN_USER || 'superadmin').trim();
  const password = (process.env.BOOTSTRAP_SUPERADMIN_PASS || '').trim();
  const email = (process.env.BOOTSTRAP_SUPERADMIN_EMAIL || '').trim();
  const force = process.argv.includes('--force');

  if (!password) {
    console.error('BOOTSTRAP_SUPERADMIN_PASS is required.');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('BOOTSTRAP_SUPERADMIN_PASS must be at least 8 characters.');
    process.exit(1);
  }

  mongoose.Promise = global.Promise;
  await mongoose.connect(config.mongo.uri);

  const count = await User.countDocuments({});
  if (count > 0 && !force) {
    console.log('Users already exist. Not creating superadmin. Use --force to override.');
    process.exit(0);
  }

  // If force: upsert by username
  const passwordHash = await bcrypt.hash(password, 10);

  const doc = await User.findOneAndUpdate(
    { username },
    {
      username,
      email,
      passwordHash,
      role: 'superadmin',
      status: 'active',
      allowedHours: { start: '00:00', end: '23:59' },
      forceChangePassword: false
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  console.log('Superadmin ready:', { id: String(doc._id), username: doc.username, role: doc.role });
  process.exit(0);
}

main().catch((e) => {
  console.error('Bootstrap failed:', e && e.message ? e.message : e);
  process.exit(1);
});
