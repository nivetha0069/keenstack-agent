# Security Notes — KeenStack AI Agent (GitHub Pages Frontend)

## POC Security Model

This frontend is a **Proof of Concept**. The security model is acceptable for internal demos but must be upgraded for production.

### What's in Place (POC)
- Shared secret (`x-keen-bot-secret`) entered by user via modal on first load
- Secret stored in `localStorage` — never committed to source code
- CORS rule restricts API calls to the specific GitHub Pages origin
- HTTPS enforced by GitHub Pages automatically

### What's NOT Secure for Production
- **GitHub Pages is public** — anyone can view the frontend source code
- **Shared secret in localStorage** — if compromised, anyone can call the API
- **No user authentication** — the API trusts the header secret, not a user identity
- **CORS is not security** — it prevents browser-based cross-origin calls but does not stop direct API calls (curl, Postman, etc.)

---

## Production Recommendations

| Area | POC | Production |
|------|-----|------------|
| Auth | Shared secret header | OAuth 2.0 with PKCE or ServiceNow OAuth provider |
| Frontend hosting | GitHub Pages (public) | ServiceNow UI Page, or authenticated private hosting |
| Secret storage | localStorage | OAuth tokens with refresh, managed by auth flow |
| CORS | Allow GitHub Pages origin | Allow only authenticated origins |
| API access control | Secret header check | ServiceNow ACLs + OAuth user context |
| User identity | Hardcoded email | Derived from OAuth token / Teams SSO |

### OAuth Migration Path
1. Configure ServiceNow as OAuth provider
2. Frontend initiates OAuth Authorization Code flow with PKCE
3. ServiceNow issues access + refresh tokens
4. Frontend sends `Authorization: Bearer <token>` instead of shared secret
5. ServiceNow REST API validates token and extracts user identity
6. No shared secret needed

---

## Known Limitations

- **Teams tab is NOT a Bot Framework bot** — it cannot send proactive messages, handle conversation references, or use Teams activity callbacks
- **Browser notifications are local** — they are not Teams mobile push notifications
- **Chat history is browser-local** — clearing browser data clears history
- **No server-side session** — the frontend manages all state
- **API secret rotation** requires manual re-entry by all users
