# Security Checklist — KeenStack AI Agent (Standalone Frontend)

Complete this checklist before deploying to production.

---

## API Security

- [ ] **Shared secret** is set and not hardcoded in source code
  - The secret is entered by the user at first launch and stored in browser localStorage
  - For production: migrate to OAuth2 with PKCE or ServiceNow OAuth tokens

- [ ] **CORS rule** in ServiceNow allows ONLY your GitHub Pages domain
  - ✅ `https://YOUR_USERNAME.github.io`
  - ❌ Do NOT use wildcard `*`

- [ ] **ServiceNow ACLs** enforce proper access control on REST API endpoints
  - The bot API should validate the caller's permissions
  - ACLs apply regardless of how the API is called

---

## Frontend Security

- [ ] **No secrets in source code** — the API secret is entered at runtime, not in `app.js`

- [ ] **GitHub repository** is public (required for free GitHub Pages)
  - This is fine — there are no secrets in the frontend code
  - The shared secret is entered by each user separately

- [ ] **HTTPS enforced** — GitHub Pages provides this automatically

- [ ] **No sensitive data in URL parameters** — the app does not pass secrets via URL

---

## Authentication

- [ ] **POC approach** (shared secret in header):
  - Acceptable for internal POC / demo
  - Secret should be rotated periodically
  - Each user enters their own secret (not shared via code)

- [ ] **Production approach** (future):
  - Migrate to OAuth2 Authorization Code flow with PKCE
  - ServiceNow OAuth provider endpoint
  - Token refresh handled automatically by frontend
  - Eliminates shared secret entirely

---

## ServiceNow REST API

- [ ] **Rate limiting** configured on the Scripted REST API
  - Prevents abuse from the frontend (intentional or accidental)

- [ ] **Input validation** — API validates all incoming parameters
  - `message` field sanitized
  - `conversation_id` validated
  - `planning_mode` / `execute_plan` are boolean only

- [ ] **Response sanitization** — no internal system details leaked in error responses

---

## Teams App

- [ ] **App ID** is a unique GUID (not reused)
- [ ] **`validDomains`** contains only your GitHub Pages domain and `ven08793.service-now.com`
- [ ] **`contentUrl`** points to your GitHub Pages URL (HTTPS)

---

## Browser / Client

- [ ] **localStorage** is used for:
  - Chat history (non-sensitive conversation text)
  - API secret (POC only — acceptable for internal use)
  - No PII beyond what the user types in chat

- [ ] **Browser notifications** require explicit user permission (Notification API prompt)

---

## Post-Deployment Verification

- [ ] App installs in Teams without errors
- [ ] Chat UI loads inside Teams tab
- [ ] API calls succeed (no CORS errors in console)
- [ ] Agent responds to messages
- [ ] Planning Mode works
- [ ] Execute Plan works
- [ ] History drawer shows past conversations
- [ ] Feedback buttons work
- [ ] Notifications fire when enabled
- [ ] Works on Teams desktop
- [ ] Works on Teams mobile (iOS/Android)
- [ ] No console errors
