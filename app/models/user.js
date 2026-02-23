'use strict';

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, index: true, required: true, trim: true },
  email: { type: String, default: '', trim: true },
  passwordHash: { type: String, required: true },
  role: {
    type: String,
    enum: ['superadmin', 'admin', 'operator', 'viewer'],
    default: 'viewer'
  },
  status: {
    type: String,
    enum: ['active', 'disabled'],
    default: 'active'
  },
  allowedHours: {
    start: { type: String, default: '00:00' },
    end: { type: String, default: '23:59' }
  },
  forceChangePassword: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 }, // bump to revoke all existing tokens for this user
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

userSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('User', userSchema);
