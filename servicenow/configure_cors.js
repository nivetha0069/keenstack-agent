// ============================================================================
// KeenStack AI Agent — ServiceNow CORS Configuration
// Run in: System Definition → Scripts - Background
// ============================================================================
// PURPOSE:
//   Adds a CORS rule to allow the GitHub Pages frontend to call
//   the ServiceNow Scripted REST API from the browser.
//
// IMPORTANT:
//   Replace nivetha0069 below with your actual GitHub username.
//   The CORS rule allows the frontend to make cross-origin API calls.
// ============================================================================

(function() {
    // -----------------------------------------------------------------------
    // CONFIGURATION — Update this with your GitHub Pages domain
    // -----------------------------------------------------------------------
    var GITHUB_PAGES_DOMAIN = 'https://nivetha0069.github.io';
    // If using a custom domain: var GITHUB_PAGES_DOMAIN = 'https://your-custom-domain.com';

    // -----------------------------------------------------------------------
    // Check if CORS rule already exists
    // -----------------------------------------------------------------------
    var existing = new GlideRecord('sys_cors_rule');
    existing.addQuery('name', 'KeenStack AI Agent Frontend');
    existing.query();

    if (existing.next()) {
        gs.info('CORS rule already exists: ' + existing.getUniqueValue());
        gs.info('Current domain: ' + existing.getValue('domain'));

        // Update domain if needed
        existing.setValue('domain', GITHUB_PAGES_DOMAIN);
        existing.update();
        gs.info('Updated CORS domain to: ' + GITHUB_PAGES_DOMAIN);
    } else {
        // -----------------------------------------------------------------------
        // Create new CORS rule
        // -----------------------------------------------------------------------
        var cors = new GlideRecord('sys_cors_rule');
        cors.initialize();
        cors.setValue('name', 'KeenStack AI Agent Frontend');
        cors.setValue('domain', GITHUB_PAGES_DOMAIN);
        cors.setValue('active', true);

        // REST API path — allow access to the bot API
        cors.setValue('rest_api', 'keen_ai_bot');

        // HTTP methods allowed
        cors.setValue('http_get', true);
        cors.setValue('http_post', true);
        cors.setValue('http_put', false);
        cors.setValue('http_delete', false);
        cors.setValue('http_patch', false);

        // Allow credentials (needed for auth headers)
        // cors.setValue('allow_credentials', true);

        // Headers
        cors.setValue('max_age', 3600);

        var sysId = cors.insert();
        gs.info('Created CORS rule: ' + sysId);
        gs.info('Domain: ' + GITHUB_PAGES_DOMAIN);
    }

    gs.info('');
    gs.info('=== CORS Configuration Complete ===');
    gs.info('The frontend at ' + GITHUB_PAGES_DOMAIN + ' can now call');
    gs.info('POST /api/kest/keen_ai_bot/message');
    gs.info('GET  /api/kest/keen_ai_bot/status');
    gs.info('');
    gs.info('NEXT STEP: Deploy the frontend to GitHub Pages and test.');
})();
