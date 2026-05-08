// ============================================================================
// KeenStack AI Agent — Teams Integration
// ServiceNow Background Script: Enable Teams iframe Embedding
// ============================================================================
// PURPOSE:
//   Run this in ServiceNow → System Definition → Scripts - Background
//   to allow Microsoft Teams to embed the ServiceNow portal in an iframe.
//
// ⚠️  SECURITY WARNING:
//   This modifies instance-wide security headers. Review your organization's
//   security policy before running. The CSP frame-ancestors approach is
//   preferred over X-Frame-Options because:
//     1. CSP frame-ancestors supports multiple origins
//     2. CSP takes precedence over X-Frame-Options when both are set
//     3. X-Frame-Options ALLOW-FROM is deprecated in modern browsers
//
//   For a more isolated approach, consider creating a dedicated Service Portal
//   (see README.md → "Alternative: Dedicated Service Portal for Teams").
// ============================================================================

gs.info('=== KeenStack Teams Integration — Enabling iframe Embedding ===');

// ---------------------------------------------------------------------------
// APPROACH 1 (RECOMMENDED): CSP frame-ancestors
// ---------------------------------------------------------------------------
// This is the modern, standards-compliant approach. When both CSP
// frame-ancestors and X-Frame-Options are present, CSP takes precedence
// in all modern browsers.
//
// Allowed origins:
//   - 'self'                          → same-origin (ServiceNow portal itself)
//   - https://teams.microsoft.com     → Teams web client
//   - https://*.teams.microsoft.com   → Teams subdomains
//   - https://*.skype.com             → Teams backend (Skype infrastructure)
//   - https://*.microsoft.com         → Teams desktop app WebView
// ---------------------------------------------------------------------------

var cspFrameAncestors = "'self' https://teams.microsoft.com https://*.teams.microsoft.com https://*.skype.com https://*.microsoft.com";

gs.setProperty('glide.security.policy.csp.frame-ancestors', cspFrameAncestors);
gs.info('SET glide.security.policy.csp.frame-ancestors = ' + cspFrameAncestors);

// ---------------------------------------------------------------------------
// APPROACH 2 (FALLBACK): X-Frame-Options
// ---------------------------------------------------------------------------
// Only use this if your ServiceNow version does not support CSP
// frame-ancestors, or as a belt-and-suspenders approach.
//
// NOTE: ALLOW-FROM is deprecated in Chrome/Edge. Modern browsers ignore it.
// CSP frame-ancestors is the replacement. Setting this to ALLOW-FROM is
// harmless but provides no actual protection in modern browsers.
// If CSP frame-ancestors is set (above), this is effectively ignored.
// ---------------------------------------------------------------------------

// Option A: Disable X-Frame-Options entirely (CSP takes over)
gs.setProperty('glide.ui.x_frame_options', '');
gs.info('SET glide.ui.x_frame_options = (empty — disabled, CSP takes precedence)');

// Option B (alternative): Set ALLOW-FROM for legacy browser support
// Uncomment the line below INSTEAD of Option A if you need legacy support:
// gs.setProperty('glide.ui.x_frame_options', 'ALLOW-FROM https://teams.microsoft.com');
// gs.info('SET glide.ui.x_frame_options = ALLOW-FROM https://teams.microsoft.com');

// ---------------------------------------------------------------------------
// COOKIE SETTINGS: Required for cross-origin iframe authentication
// ---------------------------------------------------------------------------
// Without SameSite=None and Secure=true, the browser will not send
// ServiceNow session cookies inside the Teams iframe, causing the user
// to be logged out or stuck in a login loop.
// ---------------------------------------------------------------------------

gs.setProperty('glide.cookies.samesite', 'none');
gs.info('SET glide.cookies.samesite = none');

gs.setProperty('glide.cookies.secure', 'true');
gs.info('SET glide.cookies.secure = true');

gs.info('');
gs.info('=== iframe Embedding Enabled ===');
gs.info('Restart the ServiceNow instance or wait for cache refresh.');
gs.info('Then test by loading the portal in a Teams tab.');
gs.info('');
gs.info('To verify, run check_iframe_settings.js again.');
