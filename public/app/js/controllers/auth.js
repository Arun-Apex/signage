'use strict';

angular.module('pisignage.auth.controllers', ['pisignage.auth'])
  .controller('LoginCtrl', function ($scope, $http, $state, $rootScope, Auth) {
    $scope.form = { username: '', password: '' };
    $scope.err = null;
    $scope.loading = false;

    if (Auth.isLoggedIn()) {
      $state.go('home.players.players');
      return;
    }

    $scope.login = function () {
      $scope.err = null;
      $scope.loading = true;

      $http.post('/api/auth/login', {
        username: $scope.form.username,
        password: $scope.form.password
      }).then(function (res) {
        var d = res.data || {};
        if (d.ok && d.token) {
          Auth.save(d.token, d.user || null);
          // Notify services/controllers to load authenticated data
          try { $rootScope.$broadcast('auth:login'); } catch (e) {}
          $state.go('home.players.players');
        } else {
          $scope.err = 'Login failed';
        }
      }).catch(function (e) {
        $scope.err = (e && e.data && (e.data.error || e.data.message)) ? (e.data.error || e.data.message) : 'Login failed';
      }).finally(function () {
        $scope.loading = false;
      });
    };
  });
