'use strict';

var express = require('express'),
    path = require('path'),
    fs = require('fs'),
    config = require('./config'),
    serveIndex = require('serve-index');

var favicon = require('serve-favicon'),             //express middleware
    errorHandler = require('errorhandler'),
    logger = require('morgan'),
    methodOverride = require('method-override'),
    bodyParser = require('body-parser'),
    cookieParser = require('cookie-parser');



//CORS middleware  , add more controls for security like site names, timeout etc.
var allowCrossDomain = function (req, res, next) {
    res.header('Access-Control-Allow-Origin', req.headers.origin);
    res.header('Access-Control-Allow-Credentials', true);
    res.header('Vary', "Origin");   //https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Access-Control-Allow-Origin
    res.header('Access-Control-Expose-Headers', 'Content-Length');
    res.header('Access-Control-Allow-Methods', 'HEAD,GET,PUT,POST,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type,Content-Length,Response-Type, X-Requested-With,origin,accept,Authorization,x-access-token,Last-Modified');

    if (req.method == 'OPTIONS') {
        res.sendStatus(200);
    }
    else {
        next();
    }
}

var basicHttpAuth = function(req,res,next) {

    // ---- Allow UI + static assets WITHOUT Basic Auth (so browser doesn't prompt) ----
    var url = req.originalUrl || req.url || '';
    var p = req.path || '';

    if (
        p === '/' ||
        p === '/index.html' ||
        p === '/favicon.ico' ||
        p.indexOf('/app/') === 0 ||
        p.indexOf('/libs/') === 0 ||
        p.indexOf('/views/') === 0 ||
        p.indexOf('/partials/') === 0 ||
        p.indexOf('/extras/') === 0 ||
        // Allow media previews in CMS without triggering browser Basic-Auth popup
        p.indexOf('/media') === 0 ||
        p.indexOf('/public/') === 0 ||
        p.indexOf('/socket.io/') === 0 ||
        p === '/pi-config.js' // some builds reference this directly
    ) {
        return next();
    }

    // Allow JWT auth endpoints without Basic auth
    if (url.indexOf('/api/auth/') === 0) return next();

    var auth = req.headers['authorization'] || '';

    // If request uses Bearer token (JWT), skip Basic auth
    if (auth && /^Bearer\s+/i.test(auth)) return next();

    // If there is no Authorization header, trigger Basic prompt (legacy behavior)
    if (!auth) {
        res.statusCode = 401;
        res.setHeader('WWW-Authenticate', 'Basic realm="Secure Area"');
        return res.end('<html><body>Authentication required to access this path</body></html>');
    }

    // Expect: "Basic base64(username:password)"
    var tmp = auth.split(' ');
    if (tmp.length < 2 || !/^Basic$/i.test(tmp[0])) {
        res.statusCode = 401;
        res.setHeader('WWW-Authenticate', 'Basic realm="Secure Area"');
        return res.end('<html><body>Authentication required to access this path</body></html>');
    }

    var plain_auth = '';
    try {
        var buf = Buffer.from(tmp[1], 'base64');
        plain_auth = buf.toString();
    } catch (e) {
        res.statusCode = 401;
        res.setHeader('WWW-Authenticate', 'Basic realm="Secure Area"');
        return res.end('<html><body>Authentication required to access this path</body></html>');
    }

    // plain_auth = "username:password"
    var creds = plain_auth.split(':');
    var username = creds[0] || '';
    var password = creds[1] || '';

    require('../app/controllers/licenses').getSettingsModel(function(err,settings){
        if (err) {
            console.log("http request rejected for download for "+req.path+" (settings error)");
            res.statusCode = 401;
            res.setHeader('WWW-Authenticate', 'Basic realm="Secure Area"');
            return res.end('<html><body>Authentication required to access this path</body></html>');
        }

        if( (!settings.authCredentials) ||
            ((!settings.authCredentials.user || username == settings.authCredentials.user) &&
             (!settings.authCredentials.password || password == settings.authCredentials.password)) ) {
            //console.log("http request authorized for download for "+req.path);
            return next();
        } else {
            console.log("http request rejected for download for "+req.path);
            res.statusCode = 401;   // or alternatively just reject them altogether with a 403 Forbidden
            res.setHeader('WWW-Authenticate', 'Basic realm="Secure Area"');
            return res.end('<html><body>Authentication required to access this path</body></html>');
        }
    })
}

module.exports = function (app) {

    //CORS related  http://stackoverflow.com/questions/7067966/how-to-allow-cors-in-express-nodejs
    app.use(allowCrossDomain);

    if (process.env.NODE_ENV == 'development') {

        // Disable caching of scripts for easier testing
        app.use(function noCache(req, res, next) {
            if (req.url.indexOf('/scripts/') === 0) {
                res.header('Cache-Control', 'no-cache, no-store, must-revalidate');
                res.header('Pragma', 'no-cache');
                res.header('Expires', 0);
            }
            next();
        });
        app.use(errorHandler());
        app.locals.pretty = true;
        app.locals.compileDebug = true;
    }

    if (process.env.NODE_ENV == 'production') {
        app.use(favicon(path.join(config.root, 'public/app/img', 'favicon.ico')));
    };

    // ============================================================
    // IMPORTANT CHANGE:
    // DO NOT apply BasicAuth globally, otherwise CMS /api calls will
    // trigger browser login popups (especially after uploads).
    //
    // We apply BasicAuth ONLY to legacy download endpoints used by players:
    //   /sync_folders, /releases, /licenses
    // ============================================================

    // /sync_folders (players download content from here)
    app.use('/sync_folders',
        basicHttpAuth,
        function(req, res, next){
            // Player uses --no-cache header in wget to download assets. The --no-cache flag sends the following headers
            // Cache-Control: no-cache , Pragma: no-cache
            // This causes 200 OK response for all requests. Hence remove this header to minimise data-transfer costs.
            delete req.headers['cache-control'];  // delete header
            delete req.headers['pragma'];  // delete header
            fs.stat(path.join(config.syncDir,req.path), function(err, stat){
                if (!err && stat.isDirectory()) {
                    res.setHeader('Last-Modified', (new Date()).toUTCString());
                }
                next();
            })
        },
        serveIndex(config.syncDir)
    );
    app.use('/sync_folders', basicHttpAuth, express.static(config.syncDir));

    // /releases (player software updates)
    app.use('/releases', basicHttpAuth, express.static(config.releasesDir));

    // /licenses (license files)
    app.use('/licenses', basicHttpAuth, express.static(config.licenseDir));

    // Public media previews (CMS uses this; do NOT BasicAuth this)
    app.use('/media', express.static(path.join(config.mediaDir)));

    // Public UI
    app.use(express.static(path.join(config.root, 'public')));

    app.set('view engine', 'pug');
    app.locals.basedir = config.viewDir; //for jade root

    app.set('views', config.viewDir);

    //app.use(logger('dev'));
    app.use(bodyParser.json());
    app.use(bodyParser.urlencoded({ extended: true }));
    app.use(methodOverride());

    app.use(cookieParser());

    app.use(require('./routes'));

    // custom error handler
    app.use(function (err, req, res, next) {
        if (err.message.indexOf('not found') >= 0)
            return next();
        //ignore range error as well
        if (err.message.indexOf('Range Not Satisfiable') >=0 )
            return res.send();
        console.error(err.stack)
        res.status(500).render('500')
    })

    app.use(function (req, res, next) {
        //res.redirect('/');
        res.status(404).render('404', {url: req.originalUrl})
    })
};