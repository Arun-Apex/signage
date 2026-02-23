'use strict';

angular.module('pisignage.auth', [])
  .factory('Auth', function ($window) {
    var KEY_TOKEN = 'ps_jwt';
    var KEY_USER  = 'ps_user';

    var auth = {
      token: null,
      user: null,

      load: function () {
        try {
          auth.token = $window.localStorage.getItem(KEY_TOKEN) || null;
          var u = $window.localStorage.getItem(KEY_USER);
          auth.user = u ? JSON.parse(u) : null;
        } catch (e) {
          auth.token = null;
          auth.user = null;
        }
      },

      save: function (token, user) {
        auth.token = token || null;
        auth.user = user || null;
        if (token) $window.localStorage.setItem(KEY_TOKEN, token);
        if (user)  $window.localStorage.setItem(KEY_USER, JSON.stringify(user));
      },

      clear: function () {
        auth.token = null;
        auth.user = null;
        $window.localStorage.removeItem(KEY_TOKEN);
        $window.localStorage.removeItem(KEY_USER);
      },

      isLoggedIn: function () {
        return !!auth.token;
      },

      role: function () {
        return (auth.user && auth.user.role) ? auth.user.role : null;
      },

      hasAnyRole: function () {
        var r = auth.role();
        if (!r) return false;
        var allowed = Array.prototype.slice.call(arguments);
        return allowed.indexOf(r) !== -1;
      }
    };

    auth.load();
    return auth;
  })

  .factory('authInterceptor', function ($q, $injector, Auth) {
    return {
      request: function (config) {
        config = config || {};
        config.headers = config.headers || {};

        // Don’t attach Bearer to login calls
        if (Auth.token && !(config.url && config.url.indexOf('/api/auth/login') !== -1)) {
          config.headers.Authorization = 'Bearer ' + Auth.token;
        }
        return config;
      },

      responseError: function (rejection) {
        if (rejection && rejection.status === 401) {
          try {
            var data = rejection.data || {};
            if (data.error === 'invalid_or_expired_token') {
              Auth.clear();
              var $state = $injector.get('$state');
              $state.go('login');
            }
          } catch (e) {}
        }
        return $q.reject(rejection);
      }
    };
  });
