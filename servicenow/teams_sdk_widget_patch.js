// ============================================================================
// KeenStack AI Agent — Teams SDK Integration Patch
// Add to KEEN_AI_Chat_Widget client controller in ServiceNow Widget Editor.
// ============================================================================
// STEP 1: Add this script tag to widget HTML template:
// <script src="https://res.cdn.office.net/teams-js/2.0.0/js/MicrosoftTeams.min.js"></script>
// ============================================================================

(function teamsIntegration($scope, $location, $window, $timeout) {
    'use strict';

    function isRunningInTeams() {
        if ($location.search().teams === 'true') return true;
        if ($window.microsoftTeams) return true;
        try {
            if ($window.self !== $window.top) {
                var ref = $window.document.referrer || '';
                if (ref.indexOf('teams.microsoft.com') !== -1) return true;
            }
        } catch (e) { return true; }
        return false;
    }

    function applyTeamsTheme(theme) {
        var body = $window.document.body;
        ['teams-theme-dark','teams-theme-contrast','teams-theme-light'].forEach(function(c) {
            body.classList.remove(c);
        });
        var map = { dark: 'teams-theme-dark', contrast: 'teams-theme-contrast', default: 'teams-theme-light' };
        body.classList.add(map[theme] || map['default']);
        $timeout(function() { $scope.teamsTheme = theme; });
    }

    function initTeamsSDK() {
        if (!$window.microsoftTeams) return;
        var teams = $window.microsoftTeams;
        teams.app.initialize().then(function() {
            return teams.app.getContext();
        }).then(function(ctx) {
            $timeout(function() {
                $scope.teamsMode = true;
                $scope.teamsUser = {
                    email: (ctx.user && ctx.user.loginHint) || '',
                    displayName: (ctx.user && ctx.user.displayName) || '',
                    tenantId: (ctx.user && ctx.user.tenant && ctx.user.tenant.id) || '',
                    theme: (ctx.app && ctx.app.theme) || 'default'
                };
                applyTeamsTheme($scope.teamsUser.theme);
            });
            teams.app.registerOnThemeChangeHandler(applyTeamsTheme);
            teams.app.notifySuccess();
        }).catch(function(err) {
            console.error('[KeenStack] Teams SDK init failed:', err);
        });
    }

    function readURLParams() {
        var p = $location.search();
        if (p.teams === 'true') {
            $scope.teamsMode = true;
            $scope.teamsUser = { email: p.user_email || '', displayName: p.user_name || '' };
            if (p.teams_theme) applyTeamsTheme(p.teams_theme);
        }
    }

    if (!isRunningInTeams()) { $scope.teamsMode = false; return; }
    $scope.teamsMode = true;
    $window.microsoftTeams ? initTeamsSDK() : readURLParams();

})(/* inject $scope, $location, $window, $timeout */);
