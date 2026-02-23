'use strict';

const mongoose = require('mongoose');
const rest = require('../others/restware');
const { readableFolderCriteria } = require('../others/folder-acl');

let Folder;
try {
  Folder = mongoose.model('Folder');
} catch (e) {
  Folder = require('../models/folder');
}

async function ensureRootFolder() {
  // Root is a single document with parentId=null and name='Root'
  let root = await Folder.findOne({ parentId: null, name: 'Root' });
  if (!root) {
    root = await Folder.create({
      name: 'Root',
      parentId: null,
      acl: { roles: ['superadmin', 'admin', 'operator', 'viewer'], users: [] },
      createdBy: { name: 'system' }
    });
  }
  return root;
}

exports.list = async function (req, res) {
  try {
    await ensureRootFolder();
    const criteria = readableFolderCriteria(req);
    const folders = await Folder.find(criteria).sort({ parentId: 1, name: 1 }).lean();
    return rest.sendSuccess(res, 'Sending folders', folders);
  } catch (e) {
    return rest.sendError(res, 'Unable to list folders: ' + e);
  }
};

exports.create = async function (req, res) {
  try {
    await ensureRootFolder();
    const name = String((req.body && req.body.name) || '').trim();
    const parentId = (req.body && req.body.parentId) ? req.body.parentId : null;
    if (!name) return rest.sendError(res, 'Folder name is required');

    const createdBy = req.userDb ? { _id: req.userDb._id, name: req.userDb.username } : { name: 'unknown' };
    const doc = await Folder.create({ name, parentId: parentId || null, createdBy });
    return rest.sendSuccess(res, 'Folder created', doc);
  } catch (e) {
    return rest.sendError(res, 'Unable to create folder: ' + e);
  }
};

exports.rename = async function (req, res) {
  try {
    const id = req.params.id;
    const name = String((req.body && req.body.name) || '').trim();
    if (!name) return rest.sendError(res, 'Folder name is required');

    const folder = await Folder.findById(id);
    if (!folder) return rest.sendError(res, 'Folder not found');
    if (folder.parentId === null && folder.name === 'Root') return rest.sendError(res, 'Root folder cannot be renamed');

    folder.name = name;
    await folder.save();
    return rest.sendSuccess(res, 'Folder renamed', folder);
  } catch (e) {
    return rest.sendError(res, 'Unable to rename folder: ' + e);
  }
};

exports.setAcl = async function (req, res) {
  try {
    const id = req.params.id;
    const roles = (req.body && req.body.roles) || [];
    const users = (req.body && req.body.users) || [];

    const folder = await Folder.findById(id);
    if (!folder) return rest.sendError(res, 'Folder not found');

    folder.acl = {
      roles: Array.isArray(roles) ? roles : [],
      users: Array.isArray(users) ? users : []
    };
    await folder.save();
    return rest.sendSuccess(res, 'Folder ACL updated', folder);
  } catch (e) {
    return rest.sendError(res, 'Unable to update folder ACL: ' + e);
  }
};

exports.remove = async function (req, res) {
  try {
    const id = req.params.id;
    const folder = await Folder.findById(id);
    if (!folder) return rest.sendError(res, 'Folder not found');
    if (folder.parentId === null && folder.name === 'Root') return rest.sendError(res, 'Root folder cannot be deleted');

    // prevent delete if has children
    const children = await Folder.countDocuments({ parentId: folder._id });
    if (children > 0) return rest.sendError(res, 'Folder has subfolders; delete/move them first');

    await Folder.deleteOne({ _id: folder._id });
    return rest.sendSuccess(res, 'Folder deleted', { _id: folder._id });
  } catch (e) {
    return rest.sendError(res, 'Unable to delete folder: ' + e);
  }
};

exports.getRootId = async function () {
  const root = await ensureRootFolder();
  return String(root._id);
};
