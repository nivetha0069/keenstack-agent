// ============================================================================
// ServiceNow CORS Setup — KeenStack AI Agent (GitHub Pages Frontend)
// ============================================================================
// Run this in: System Definition → Scripts - Background
// Purpose: Allow the GitHub Pages frontend to call the KeenStack bot REST API.
// ============================================================================

(function () {
    var GITHUB_PAGES_ORIGIN = 'https://nivetha0069.github.io';

    var existing = new GlideRecord('sys_cors_rule');
    existing.addQuery('name', 'KeenStack GitHub Pages CORS');
    existing.query();

    if (existing.next()) {
        gs.info('CORS rule already exists: ' + existing.getUniqueValue());
        existing.setValue('domain', GITHUB_PAGES_ORIGIN);
        existing.setValue('http_method', 'GET,POST,OPTIONS');
        existing.setValue('http_headers', 'Content-Type,Accept,x-keen-bot-secret');
        existing.update();
        gs.info('CORS rule updated.');
    } else {
        var cors = new GlideRecord('sys_cors_rule');
        cors.initialize();
        cors.setValue('name', 'KeenStack GitHub Pages CORS');
        cors.setValue('domain', GITHUB_PAGES_ORIGIN);
        cors.setValue('http_method', 'GET,POST,OPTIONS');
        cors.setValue('http_headers', 'Content-Type,Accept,x-keen-bot-secret');
        cors.setValue('active', true);
        cors.insert();
        gs.info('CORS rule created for ' + GITHUB_PAGES_ORIGIN);
    }
})();
