// ============================================================================
// KeenStack AI Agent — Teams Integration
// ServiceNow Background Script: Check Current iframe Embedding Settings
// ============================================================================
// PURPOSE:
//   Run this in ServiceNow → System Definition → Scripts - Background
//   to inspect the current X-Frame-Options and CSP frame-ancestors settings.
//   This helps you understand what needs to change before Teams can embed
//   the ServiceNow portal in an iframe.
// ============================================================================

gs.info('=== KeenStack Teams Integration — iframe Settings Check ===');
gs.info('');

// 1. X-Frame-Options header
var xfo = gs.getProperty('glide.ui.x_frame_options');
gs.info('glide.ui.x_frame_options = ' + (xfo || '(not set — defaults to SAMEORIGIN)'));

// 2. CSP frame-ancestors directive
var cspFA = gs.getProperty('glide.security.policy.csp.frame-ancestors');
gs.info('glide.security.policy.csp.frame-ancestors = ' + (cspFA || '(not set)'));

// 3. General CSP header (may override portal-level settings)
var cspHeader = gs.getProperty('glide.security.policy.csp.header');
gs.info('glide.security.policy.csp.header = ' + (cspHeader || '(not set)'));

// 4. Service Portal-specific CSP (if configured per-portal)
var spCSP = gs.getProperty('glide.security.policy.csp.sp.header');
gs.info('glide.security.policy.csp.sp.header = ' + (spCSP || '(not set)'));

// 5. Cookie SameSite setting (critical for cross-origin iframe auth)
var sameSite = gs.getProperty('glide.cookies.samesite');
gs.info('glide.cookies.samesite = ' + (sameSite || '(not set — defaults may vary by version)'));

var secureCookie = gs.getProperty('glide.cookies.secure');
gs.info('glide.cookies.secure = ' + (secureCookie || '(not set)'));

gs.info('');
gs.info('=== End of iframe Settings Check ===');
gs.info('Review the values above. If X-Frame-Options is SAMEORIGIN or DENY,');
gs.info('Teams will not be able to embed the ServiceNow portal.');
gs.info('Run enable_teams_iframe.js to configure the required settings.');
