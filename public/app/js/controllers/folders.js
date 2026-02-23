'use strict';

angular.module('piFolders.controllers', [])
  .controller('FoldersCtrl', function ($scope, $rootScope, $http, $window, piUrls, assetLoader, Auth) {
    $scope.auth = Auth;

    $scope.folders = [];
    $scope.flatFolders = [];
    $scope.selectedFolder = null;

    function loadSelectedId() {
      try {
        return $window.localStorage.getItem('ps_selected_folder') || null;
      } catch (e) {
        return null;
      }
    }

    function saveSelectedId(id) {
      try {
        if (id) $window.localStorage.setItem('ps_selected_folder', id);
        else $window.localStorage.removeItem('ps_selected_folder');
      } catch (e) {}
    }

    function flattenTree(list) {
      var byParent = {};
      list.forEach(function (f) {
        var p = f.parentId || 'ROOT';
        byParent[p] = byParent[p] || [];
        byParent[p].push(f);
      });
      Object.keys(byParent).forEach(function (k) {
        byParent[k].sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); });
      });

      var out = [];
      function walk(parentKey, depth) {
        (byParent[parentKey] || []).forEach(function (f) {
          var copy = angular.copy(f);
          copy._depth = depth;
          out.push(copy);
          walk(String(f._id), depth + 1);
        });
      }
      walk('ROOT', 0);
      return out;
    }

    function refresh() {
      // Don't call protected endpoints before login
      if (!Auth || !Auth.isLoggedIn || !Auth.isLoggedIn()) return;

      $http.get(piUrls.folders).then(function (resp) {
        var data = (resp.data && resp.data.data) ? resp.data.data : [];
        $scope.folders = data;
        $scope.flatFolders = flattenTree(data);

        var selId = $rootScope.assetFolderId || loadSelectedId();
        if (selId) {
          var match = $scope.flatFolders.find(function (f) { return String(f._id) === String(selId); });
          if (match) $scope.selectedFolder = match;
        }
        if (!$scope.selectedFolder && $scope.flatFolders.length) {
          // default to Root
          var root = $scope.flatFolders.find(function (f) { return f.name === 'Root' && !f.parentId; });
          $scope.selectedFolder = root || $scope.flatFolders[0];
        }
        if ($scope.selectedFolder) {
          $rootScope.assetFolderId = $scope.selectedFolder._id;
          saveSelectedId(String($scope.selectedFolder._id));
        }
      });
    }

    $scope.fn = {};

    $scope.fn.select = function (f) {
      $scope.selectedFolder = f;
      $rootScope.assetFolderId = f._id;
      saveSelectedId(String(f._id));
      // reload assets list for this folder
      assetLoader.reload();
    };

    $scope.fn.newFolder = function () {
      var name = $window.prompt('Folder name');
      if (!name) return;
      var parentId = ($scope.selectedFolder && $scope.selectedFolder._id) ? $scope.selectedFolder._id : null;
      $http.post(piUrls.folders, { name: name, parentId: parentId }).then(function () {
        refresh();
      });
    };

    $scope.fn.rename = function ($event, f) {
      $event.preventDefault();
      $event.stopPropagation();
      var name = $window.prompt('Rename folder', f.name);
      if (!name || name === f.name) return;
      $http.post(piUrls.folders + '/' + f._id + '/rename', { name: name }).then(function () {
        refresh();
      });
    };

    $scope.fn.delete = function ($event, f) {
      $event.preventDefault();
      $event.stopPropagation();
      if (!$window.confirm('Delete folder "' + f.name + '"? (must be empty)')) return;
      $http.delete(piUrls.folders + '/' + f._id).then(function () {
        if ($scope.selectedFolder && $scope.selectedFolder._id === f._id) {
          $scope.selectedFolder = null;
          $rootScope.assetFolderId = null;
          saveSelectedId(null);
        }
        refresh();
        assetLoader.reload();
      });
    };

    // Initial load only after login
    if (Auth && Auth.isLoggedIn && Auth.isLoggedIn()) {
      refresh();
    }

    // Refresh when user logs in
    $rootScope.$on('auth:login', function () {
      refresh();
    });
  });
