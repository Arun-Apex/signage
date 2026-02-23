'use strict';

angular.module('piServerApp', [
    'ui.router',
    'ui.bootstrap',
    'ui.sortable',
    'yaru22.angular-timeago',
    'angularjs-dropdown-multiselect',
    'piConfig',
    'piIndex.controllers',
    'piGroups.controllers',
    'dashboard.controllers',
    'piAssets.controllers',
    'piFolders.controllers',
    'piAssets.services',
    'piPlayers.services',
    'piSettings.controllers',
    'piPlaylists.controllers',
    'piLabels.controllers',
    'pisignage.directives',
    'pisignage.filters',
    'pisignage.services',
    'pisignage.auth',
    'pisignage.auth.controllers'
])
.config(function ($stateProvider, $urlRouterProvider, $locationProvider, $httpProvider) {

    $urlRouterProvider.otherwise('/login');

    $stateProvider

        .state("login", {
            url: "/login",
            templateUrl: "/app/partials/login.html",
            controller: "LoginCtrl"
        })

        .state("home", {
            abstract: true,
            url: "/",
            templateUrl: 'app/partials/menu.html',
            controller: 'IndexCtrl'
        })

        .state("home.players", {
            abstract: true,
            url: "players/",
            views: {
                "main": {
                    templateUrl: 'app/partials/assets-main.html',
                    controller: 'ServerPlayerCtrl'
                }
            }
        })

        .state("home.players.players", {
            url: "players?group",
            views: {
                "left": {
                    templateUrl: '/app/partials/groups.html',
                    controller: 'GroupsCtrl'
                },
                "details": {
                    templateUrl: '/app/partials/group-details.html',
                    controller: 'GroupDetailCtrl'
                },
                "list": {
                    templateUrl: '/app/partials/players.html'
                }
            }
        })

        .state("home.dashboard", {
            url: "dashboard",
            views: {
                "main": {
                    templateUrl: '/app/partials/dashboard.html',
                    controller: 'DashboardCtrl'
                }
            }
        })

        .state("home.dashboard_players", {
            url: "dashboard/players?groupName&locationName&currentPlaylist&version&bucket",
            views: {
                "main": {
                    templateUrl: '/app/partials/players.html',
                    controller: 'ServerPlayerCtrl'
                }
            }
        })

        .state("home.assets", {
            abstract: true,
            url: "assets/",
            views: {
                "main": {
                    templateUrl: 'app/partials/assets-main.html',
                    controller: 'AssetsCtrl'
                }
            }
        })

        .state("home.assets.main", {
            url: "main",
            views: {
                "left": {
                    templateUrl: '/app/partials/folders.html',
                    controller: 'FoldersCtrl'
                },
                "left2": {
                    templateUrl: '/app/partials/playlists.html',
                    controller: 'PlaylistsCtrl'
                },
                "details": {
                    templateUrl: '/app/partials/playlist-details.html',
                    controller: 'PlaylistViewCtrl'
                },
                "list": {
                    templateUrl: '/app/partials/assets.html',
                    controller: 'AssetsEditCtrl'
                }
            }
        })

        .state("home.assets.assetDetails", {
            url: "detail/:file",
            views: {
                "left": {
                    templateUrl: '/app/partials/labels.html',
                    controller: 'LabelsCtrl'
                },
                "list": {
                    templateUrl: '/app/partials/asset-details.html',
                    controller: 'AssetViewCtrl'
                }
            }
        })

        .state("home.playlists", {
            abstract: true,
            url: "playlists/",
            views: {
                "main": {
                    templateUrl: 'app/partials/playlists-main.html',
                    controller: 'AssetsCtrl'
                }
            }
        })

        .state("home.playlists.playlistAddAssets", {
            url: "add/:playlist",
            views: {
                "list": {
                    templateUrl: '/app/partials/assets.html',
                    controller: 'AssetsEditCtrl'
                },
                "right": {
                    templateUrl: '/app/partials/playlist-add.html',
                    controller: 'PlaylistAddCtrl'
                }
            },
            data: {
                showAllAssets: true
            }
        })

        // ✅ Signage Maps page (iframe-safe via $sce)
        .state('home.signagemaps', {
            url: 'signagemaps',
            views: {
                "main": {
                    templateUrl: 'app/partials/signage-maps.html',
                    controller: 'SignageMapsCtrl'
                }
            }
        })

        .state("home.settings", {
            url: "settings",
            views: {
                "main": {
                    templateUrl: '/app/partials/settings.html',
                    controller: 'SettingsCtrl'
                }
            }
        });

    // angular.lowercase deprecated in 1.7.x, keep compatibility
    angular.lowercase = function (text) {
        return (text || '').toLowerCase();
    };

    // online/offline interceptor (existing behavior)
    $httpProvider.interceptors.push(function ($q, $rootScope) {
        var onlineStatus = false;
        return {
            'response': function (response) {
                if (!onlineStatus) {
                    onlineStatus = true;
                    $rootScope.$broadcast('onlineStatusChange', onlineStatus);
                }
                return response || $q.when(response);
            },
            'responseError': function (response) {
                if (onlineStatus) {
                    onlineStatus = false;
                    $rootScope.$broadcast('onlineStatusChange', onlineStatus);
                }
                return $q.reject(response);
            }
        };
    });

    // ✅ JWT auth interceptor you added earlier
    $httpProvider.interceptors.push('authInterceptor');

})

// ✅ Controller to provide a TRUSTED iframe URL
.controller('SignageMapsCtrl', function($scope, $sce) {
    // iframe src must be trusted, otherwise Angular may block it
    $scope.mapUrl = $sce.trustAsResourceUrl('/extras/SignageMaps.html');
})

.run(function($rootScope, $state, Auth, $http, $modal, $window) {

    // ✅ JWT UI guard
    $rootScope.$on('$stateChangeStart', function(event, toState) {
        if (toState && toState.name === 'login') return;
        if (toState && toState.name && toState.name.indexOf('home') === 0) {
            if (!Auth.isLoggedIn()) {
                event.preventDefault();
                $state.go('login');
            }
        }
    });

    // ===== keep existing serverConfig fetch behavior (but fixed for Angular context) =====
    if (typeof piUrls !== 'undefined' && piUrls.serverConfig) {
        $http.get(piUrls.serverConfig).then(function(resp) {
            var data = resp.data;
            if (data && data.success) {
                $rootScope.serverConfig = data.data || {};
                $rootScope.serverConfig.installation = $rootScope.serverConfig.installation || "local";
            } else {
                $rootScope.serverConfig = { installation: "local" };
            }

            if ($rootScope.serverConfig.installation === "local") {
                $modal.open({
                    template: [
                        '<div class="modal-header">',
                        '<h3 class="modal-title">Please Select your account name at pisignage.com</h3>',
                        '</div>',
                        '<div class="modal-body">',
                        '<input class="form-control" type="text" name="user" ng-model="serverConfig.installation" required="">',
                        '</div>',
                        '<div class="modal-footer">',
                        '<button ng-click="save()" class="btn btn-warning">Save</button>',
                        '</div>'
                    ].join(''),
                    controller: ['$scope', '$modalInstance', function($scope, $modalInstance) {
                        $scope.serverConfig = $rootScope.serverConfig;
                        $scope.save = function() {
                            $http.post(piUrls.settings, $rootScope.serverConfig)
                                .finally(function() {
                                    setTimeout($window.location.reload.bind($window.location), 2000);
                                });
                            $modalInstance.close();
                        };
                    }]
                });
            }
        }).catch(function(err) {
            console.log(err);
            $rootScope.serverConfig = { installation: "local" };
        }).finally(function() {
            if (typeof castApi !== 'undefined' && castApi && typeof castApi.init === 'function') {
                castApi.init();
            }
        });
    } else {
        $rootScope.serverConfig = { installation: "local" };
        if (typeof castApi !== 'undefined' && castApi && typeof castApi.init === 'function') {
            castApi.init();
        }
    }

});