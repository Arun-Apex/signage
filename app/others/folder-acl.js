'use strict';

const mongoose = require('mongoose');

function getUserId(req) {
  const u = req.userDb || req.user || {};
  return u.id || u._id;
}

function getUserRole(req) {
  const u = req.userDb || req.user || {};
  return u.role;
}

/**
 * Returns a Mongo criteria that matches folders readable by the current user.
 */
function readableFolderCriteria(req) {
  const role = getUserRole(req);
  const uid = getUserId(req);

  // superadmin sees everything
  if (role === 'superadmin') return {};

  const or = [];
  if (role) or.push({ 'acl.roles': role });
  if (uid) {
    try {
      or.push({ 'acl.users': new mongoose.Types.ObjectId(uid) });
    } catch (_) {
      // ignore
    }
  }
  // If nothing, match nothing
  if (!or.length) return { _id: { $exists: false } };
  return { $or: or };
}

function canReadFolder(req, folderDoc) {
  if (!folderDoc) return false;
  const role = getUserRole(req);
  if (role === 'superadmin') return true;

  const uid = String(getUserId(req) || '');
  const roles = (folderDoc.acl && folderDoc.acl.roles) || [];
  const users = (folderDoc.acl && folderDoc.acl.users) || [];

  if (role && roles.includes(role)) return true;
  if (uid && users.map(String).includes(uid)) return true;
  return false;
}

module.exports = {
  readableFolderCriteria,
  canReadFolder,
  getUserId,
  getUserRole
};
