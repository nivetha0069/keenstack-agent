// config.example.js
// This file documents the configuration values used by app.js.
// DO NOT put real secrets here. This file is committed to the repo.

const CONFIG_EXAMPLE = {
    // ServiceNow Scripted REST API base URL
    API_BASE: 'https://ven08793.service-now.com/api/kest/keen_ai_bot',

    // Polling interval in milliseconds
    POLL_INTERVAL: 2000,

    // Max time to wait for agent response (ms)
    POLL_TIMEOUT: 90000,

    // CORRECT header name for the shared secret
    // DO NOT use 'X-Bot-Secret' — that is incorrect
    SECRET_HEADER: 'x-keen-bot-secret',

    // The actual secret value — NEVER commit this
    // Users enter it via the setup modal on first load
    // It is stored in localStorage under key 'ks_secret'
    SECRET_VALUE: '<POC_SHARED_SECRET>',

    // User email sent with every POST request
    USER_EMAIL: 'nivetha.s@keenstack.com',

    // Source identifier sent with every POST request
    SOURCE: 'teams_tab',
};

// POST body shape:
// {
//   "message": "user text (or planning-wrapped text)",
//   "user_email": "nivetha.s@keenstack.com",
//   "session_id": "stable-uuid-from-localstorage",
//   "source": "teams_tab"
// }

// GET polling:
// /status?conversation_id=<from POST response>
// Wait for result.status === "complete" or "error"
