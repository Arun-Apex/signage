'use strict';

var express = require('express'),
    router = express.Router();

var multer = require('multer'),
    config = require('./config'),
    upload = multer({dest:config.uploadDir})

var assets = require('../app/controllers/assets'),
    playlists = require('../app/controllers/playlists'),
    players = require('../app/controllers/players'),
    groups = require('../app/controllers/groups'),
    labels = require('../app/controllers/labels'),
    rssFeed = require('../app/controllers/rss-feed'),
    licenses  = require('../app/controllers/licenses'),
    auth = require('../app/controllers/auth'),
    users = require('../app/controllers/users'),
    folders = require('../app/controllers/folders');
    //gcalAuthorize = require('../app/controllers/gcal-authorize');

const { requireJwt, requireRole, requireActiveUser } = require('../app/others/authz');

/**
 * Application routes
 */

//Server Routes
// if(config.gCalendar.CLIENT_ID && config.gCalendar.CLIENT_SECRET){
//     router.get('/auth/gcal/callback', gcalAuthorize.gCalCallback)     // from Google
//     router.post('/api/gcal/authorize', gcalAuthorize.gCalAuthorize)   //from client
//}

// Assets are CMS-managed; protect with JWT.
router.get('/api/files', requireJwt, requireActiveUser, assets.index);
router.get('/api/files/:file', requireJwt, requireActiveUser, assets.getFileDetails);
router.post('/api/files', requireJwt, requireActiveUser, upload.fields([{name:'assets',maxCount: 10}]), assets.createFiles);
router.post('/api/postupload', requireJwt, requireActiveUser, assets.updateFileDetails);
router.post('/api/playlistfiles', requireJwt, requireActiveUser, assets.updatePlaylist);
router.post('/api/files/:file', requireJwt, requireActiveUser, assets.updateAsset);
router.delete('/api/files/:file', requireJwt, requireActiveUser, assets.deleteFile);

// router.get('/api/calendars/:file', assets.getCalendar);
// router.post('/api/calendars/:file', assets.updateCalendar);
router.delete('/api/calendars/:file', requireJwt, requireActiveUser, assets.deleteFile);

router.post('/api/links', requireJwt, requireActiveUser, assets.createLinkFile);
router.get('/api/links/:file', requireJwt, requireActiveUser, assets.getLinkFileDetails);

// ===== VIRTUAL FOLDERS (Assets) =====
router.get('/api/folders', requireJwt, requireActiveUser, folders.list);
router.post('/api/folders', requireJwt, requireActiveUser, requireRole('superadmin'), folders.create);
router.post('/api/folders/:id/rename', requireJwt, requireActiveUser, requireRole('superadmin'), folders.rename);
router.post('/api/folders/:id/acl', requireJwt, requireActiveUser, requireRole('superadmin'), folders.setAcl);
router.delete('/api/folders/:id', requireJwt, requireActiveUser, requireRole('superadmin'), folders.remove);

router.get('/api/playlists', playlists.index);
router.get('/api/playlists/:file', playlists.getPlaylist);
router.post('/api/playlists', playlists.createPlaylist);
router.post('/api/playlists/:file', playlists.savePlaylist);

// group routes
router.get('/api/groups', groups.index)
router.get('/api/groups/:groupid', groups.getObject)
router.post('/api/groups', groups.createObject)
router.post('/api/groups/:groupid', groups.updateObject)
router.delete('/api/groups/:groupid', groups.deleteObject)

router.param('groupid', groups.loadObject)

router.get('/api/players', players.index);
router.get('/api/players/:playerid', players.getObject)
router.post('/api/players', players.createObject)
router.post('/api/players/:playerid', players.updateObject)
router.delete('/api/players/:playerid', players.deleteObject)

router.post('/api/pishell/:playerid', players.shell)
router.post('/api/snapshot/:playerid',players.takeSnapshot)
router.post('/api/swupdate/:playerid', players.swupdate)
router.post('/api/pitv/:playerid',players.tvPower);

router.post('/api/playlistmedia/:playerid/:action',  players.playlistMedia);
router.post('/api/setplaylist/:playerid/:playlist',  players.setPlaylist);

router.param('playerid', players.loadObject)

router.get('/api/labels', labels.index);
router.get('/api/labels/:label', labels.getObject)
router.post('/api/labels', labels.createObject);
router.post('/api/labels/:label', labels.updateObject);
router.delete('/api/labels/:label', labels.deleteObject);
router.get('/api/rssfeed', rssFeed.getFeeds);

require('../app/controllers/licenses').getSettingsModel(function(err,settings){
    var uploadLicense = multer({dest:(config.licenseDirPath+(settings.installation || "local"))})
    router.post('/api/licensefiles',uploadLicense.fields([{name:'assets',maxCount: 10}]),licenses.saveLicense);
})
router.get('/api/licensefiles',licenses.index);
router.delete('/api/licensefiles/:filename',licenses.deleteLicense)

router.get('/api/settings',licenses.getSettings)
router.post('/api/settings',licenses.updateSettings)

router.get('/api/serverconfig',licenses.getSettings);

router.param('label', labels.loadObject)


// ===== AUTH (JWT) =====
router.post('/api/auth/login', auth.login);
router.post('/api/auth/change-password', requireJwt, requireActiveUser, auth.changePassword);

// ===== USER MANAGEMENT (invite-only, superadmin) =====
router.get('/api/users', requireJwt, requireActiveUser, requireRole('superadmin'), users.list);
router.post('/api/users', requireJwt, requireActiveUser, requireRole('superadmin'), users.create);
router.post('/api/users/:id/disable', requireJwt, requireActiveUser, requireRole('superadmin'), users.disable);
router.post('/api/users/:id/enable', requireJwt, requireActiveUser, requireRole('superadmin'), users.enable);
router.post('/api/users/:id/role', requireJwt, requireActiveUser, requireRole('superadmin'), users.setRole);
router.post('/api/users/:id/reset-password', requireJwt, requireActiveUser, requireRole('superadmin'), users.resetPassword);
module.exports = router;

