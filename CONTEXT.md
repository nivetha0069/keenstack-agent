# KeenStack AI Agent — Teams Integration: Complete Context

## What We Built

A **standalone chat frontend** (HTML/CSS/JS) hosted on **GitHub Pages** that connects to the existing KeenStack AI Agent backend on **ServiceNow** via REST API. This is embedded as a **Microsoft Teams personal tab app** — no Azure hosting, no portal iframe, no middleware.

---

## Why We Chose This Architecture

### Original Approach (Rejected): ServiceNow Portal iframe
The initial plan was to embed the existing ServiceNow Service Portal page (`/sp?id=keen_ai_agent`) inside a Teams tab iframe. This was rejected because:
- ServiceNow session cookies expire → user gets logged out mid-conversation
- `X-Frame-Options` / CSP headers block iframe embedding by default
- Cross-origin `SameSite` cookie issues in modern browsers
- Login prompts appearing inside the iframe
- The user explicitly said **"i dont want portal at all"** and wants **"no timeouts, most seamless experience"**

### Chosen Approach: Standalone Frontend + REST API
```
Microsoft Teams Tab
    → GitHub Pages (static HTML/CSS/JS chat UI)
        → ServiceNow REST API (POST /message, GET /status)
            → NowLLM Orchestrator → ReAct Loop → ToolRouter → Domain Handlers
```

**Benefits:**
- No session cookies to expire (API uses shared secret header)
- No CSP/iframe configuration needed on ServiceNow
- No login prompts — secret is hardcoded for POC
- Lightweight, fast-loading (no Angular framework overhead)
- Custom UI matches the existing ServiceNow widget design

---

## ServiceNow Backend API (Pre-existing)

The agent backend already existed. These endpoints were already built and tested:

### POST `/api/kest/keen_ai_bot/message`
- **Purpose:** Send a user message to the agent
- **Headers:** `Content-Type: application/json`, `X-Bot-Secret: <secret>`
- **Body:** `{ "message": "...", "conversation_id": "...", "planning_mode": true/false, "execute_plan": true/false }`
- **Response:** `{ "result": { "conversation_id": "..." } }`

### GET `/api/kest/keen_ai_bot/status?conversation_id=<id>`
- **Purpose:** Poll for agent response (async processing)
- **Headers:** `X-Bot-Secret: <secret>`
- **Response:** `{ "result": { "status": "complete", "agent_response": "...", "tokens_used": ..., "tools_called": ..., "execution_time": "..." } }`

### Flow
1. Frontend sends message → POST returns `conversation_id`
2. Frontend polls GET `/status` every 2 seconds
3. When `status === "complete"`, display `agent_response`
4. Max 150 polls (~5 minutes timeout)

### Authentication
- **POC:** Shared secret in `X-Bot-Secret` header
- **Secret value:** `ksbot_afbc6d373b2c0f1c5a55122c95e45a43_1778058960717`
- **Hardcoded** in `app.js` line 17 (acceptable for POC, not for production)

---

## Files Created — Detailed Breakdown

### Repository: [github.com/nivetha0069/keenstack-agent](https://github.com/nivetha0069/keenstack-agent)
### GitHub Pages URL: `https://nivetha0069.github.io/keenstack-agent/`

---

### `index.html` — Chat UI Structure
- **Header:** Hamburger menu (history), KeenStack hexagonal SVG logo, "KEENSTACK AI" label, "ServiceNow Operations Agent" title, NowLLM + Online status pills
- **Welcome screen:** Hexagonal logo, "Ask. Route. Execute." heading, subtitle, 3 quick-action chips (Create Incident, Update Incident, Add work note)
- **Chat area:** Scrollable messages container, typing indicator with pulsing dots
- **Bottom controls:** Radio-dot checkboxes for "Planning Mode" and "Notify me when done"
- **Input bar:** KeenStack icon, textarea placeholder "Ask about incidents, CIs, changes, dependencies...", Upload CSV button, circular Send button
- **History drawer:** Slides from left, shows past conversations from localStorage
- **Toast container:** Top-right notification toasts
- **Teams SDK:** Loads `MicrosoftTeams.min.js` v2.0.0 for Teams integration

### `styles.css` — Design System (Light Theme)
- **Colors:** Warm cream background (`#f5f0e8`), white cards, KeenStack accent (`#20C9A0`), navy text (`#1a1a2e`)
- **Matches** the existing ServiceNow widget screenshot the user provided
- **Typography:** Inter font from Google Fonts, JetBrains Mono for code
- **Components:** Status pills with green/yellow/red dots, radio-dot checkboxes, message bubbles (light gray for agent, indigo-tint for user), plan blocks (green tint), metric items, feedback buttons
- **Teams dark theme override:** CSS class `.teams-theme-dark` switches all colors
- **Responsive:** Works on Teams desktop, web, and mobile viewports

### `app.js` — Application Logic
- **CONFIG block (line 12-19):** API base URL, poll interval, secret header, hardcoded secret value
- **State management:** `conversationId`, `messages[]`, `planningMode`, `notifyEnabled`, `polling`, `history[]`
- **API client:** `apiPost()` and `apiGet()` with `X-Bot-Secret` header
- **Message flow:** `handleSend()` → `apiPost('/message')` → `startPolling()` → `poll()` (recursive with setTimeout) → `handleAgentResponse()`
- **Planning mode:** When checkbox is checked, `planning_mode: true` is sent in POST body. If response contains `plan` or `proposed_plan`, a plan block with "▶ Execute Plan" button is rendered. Clicking Execute sends another POST with `execute_plan: true`.
- **Message rendering:** Markdown-like formatting (bold, italic, code blocks, line breaks), agent avatar shows "K", user avatar shows "⚡"
- **Metrics display:** Extracts `tokens_used`, `tools_called`, `execution_time`, `iterations`, `model` from response and renders as pill badges
- **Feedback:** Thumbs up/down buttons on each agent response (currently UI-only, stores no data)
- **History:** Saved to `localStorage` under key `keenstack_history`. Max 50 conversations. First user message becomes the title.
- **Notifications:** Browser Notification API — fires when agent response arrives and "Notify me when done" is checked
- **Teams SDK:** Detects Teams environment, initializes SDK, gets context (theme, user info), applies dark/light theme, calls `notifySuccess()`
- **No secret prompt:** Secret is hardcoded in CONFIG — no popup on first load

### `manifest.json` — Teams App Manifest v1.16
```json
{
  "id": "487134ac-9d3f-4471-a3fe-128f87224b39",
  "name": { "short": "KeenStack AI Agent" },
  "staticTabs": [{
    "entityId": "keenAgent",
    "name": "AI Agent",
    "contentUrl": "https://nivetha0069.github.io/keenstack-agent/",
    "scopes": ["personal"]
  }],
  "validDomains": ["nivetha0069.github.io", "ven08793.service-now.com"],
  "accentColor": "#20C9A0"
}
```

### `color.png` (192×192) and `outline.png` (32×32)
- Generated app icons with KeenStack brand colors
- Used for Teams app sidebar icon

### `keenstack-teams-app.zip`
- Deployable Teams package containing `manifest.json`, `color.png`, `outline.png`
- Ready for sideloading or Teams Admin Center upload

---

### ServiceNow Scripts (in `servicenow/` directory)

#### `configure_cors.js`
- Creates a CORS rule in ServiceNow (`sys_cors_rule` table) allowing `https://nivetha0069.github.io` to call the bot REST API
- Allows GET and POST methods
- **Must be run in ServiceNow Scripts - Background** before the frontend can call the API

#### `check_iframe_settings.js` (legacy, kept for reference)
- Diagnostic script to check X-Frame-Options, CSP, cookie settings
- Not needed for the standalone approach but useful for troubleshooting

#### `enable_teams_iframe.js` (legacy, kept for reference)
- Would have configured iframe embedding — not needed since we're not using iframes

#### `teams_sdk_widget_patch.js` (legacy, kept for reference)
- Would have been injected into the ServiceNow widget — not needed since we have our own frontend

---

### Documentation (in `docs/` directory)

#### `sso_setup.md`
- **Scenario A:** Azure AD federated with ServiceNow → SSO works automatically
- **Scenario B:** No federation → user enters credentials (acceptable for POC)
- Step-by-step Azure AD IdP configuration for ServiceNow (SAML/OIDC)

#### `security_checklist.md`
- Checklist for API security, CORS, auth, frontend security, Teams manifest, localStorage usage
- Updated for standalone architecture (no iframe concerns)

#### `demo_script.md`
- Step-by-step stakeholder demo walkthrough
- Covers: launch app → basic chat → create incident → planning mode → execute plan → notifications → history → mobile
- Key talking points and FAQ responses

---

## Deployment Status

| Step | Status |
|------|--------|
| Frontend code (HTML/CSS/JS) | ✅ Complete |
| API secret hardcoded | ✅ Set |
| GitHub repo created | ✅ `nivetha0069/keenstack-agent` |
| Code pushed to GitHub | ✅ Latest commit pushed |
| GitHub Pages enabled | ✅ Configured (main branch, root) |
| GitHub Pages live | ⏳ Should be live at `https://nivetha0069.github.io/keenstack-agent/` |
| ServiceNow CORS configured | 🔲 Need to run `configure_cors.js` in ServiceNow |
| Teams app zip built | ✅ `keenstack-teams-app.zip` ready |
| Teams app sideloaded | 🔲 Not yet installed |
| End-to-end test | 🔲 Pending CORS + Teams install |

---

## Remaining Steps

1. **Verify GitHub Pages is live** — visit `https://nivetha0069.github.io/keenstack-agent/`
2. **Run `servicenow/configure_cors.js`** in ServiceNow Scripts - Background — this allows the GitHub Pages frontend to call the ServiceNow API
3. **Test in browser** — open the GitHub Pages URL, type a message, verify it calls ServiceNow and gets a response
4. **Sideload Teams app** — Apps → Manage your apps → Upload custom app → select `keenstack-teams-app.zip`
5. **Test in Teams** — open the tab, send a message, verify full flow

---

## Key Technical Details for Context

- **ServiceNow instance:** `ven08793.service-now.com`
- **Scoped app:** `x_kest_ai_agent_v2`
- **REST API scope:** `kest` (namespace for the Scripted REST API)
- **Bot API endpoints:** `/api/kest/keen_ai_bot/message` and `/api/kest/keen_ai_bot/status`
- **Auth header:** `X-Bot-Secret`
- **Widget backend:** `ChatAgentAjax` Script Include (Global scope) — used by the portal widget via GlideAjax. The REST API wraps the same orchestrator logic.
- **Orchestrator:** NowLLMOrchestrator with ReAct loop, ToolRouter, domain handlers (ITSM, CMDB, KB, Change, Assignment), AgentLearning memory system
- **GitHub username:** `nivetha0069`
- **Teams app GUID:** `487134ac-9d3f-4471-a3fe-128f87224b39`
