'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * Virtual folder tree for Assets (DB-backed, not filesystem directories).
 *
 * ACL model (simple + effective):
 * - roles: array of roles that can READ the folder
 * - users: array of user ObjectIds that can READ the folder
 *
 * Notes:
 * - "superadmin" is always allowed (enforced in controller/helper).
 * - Write permissions are currently restricted to superadmin (can be expanded later).
 */
const FolderSchema = new Schema({
  name: { type: String, required: true, trim: true },
  parentId: { type: Schema.Types.ObjectId, ref: 'Folder', default: null, index: true },

  // Simple ACL (read access)
  acl: {
    roles: { type: [String], default: ['superadmin', 'admin', 'operator', 'viewer'] },
    users: { type: [Schema.Types.ObjectId], ref: 'User', default: [] }
  },

  createdAt: { type: Date, default: Date.now },
  createdBy: {
    _id: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, default: '' }
  }
}, {
  usePushEach: true
});

FolderSchema.index({ name: 1, parentId: 1 }, { unique: true });

module.exports = mongoose.model('Folder', FolderSchema);
