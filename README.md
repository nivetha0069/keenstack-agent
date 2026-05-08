# KeenStack AI Agent — Microsoft Teams App

> Standalone chat frontend → ServiceNow REST API → NowLLM Orchestrator
> **Zero Azure hosting. Zero portal. Zero session timeouts.**

---

## Architecture

```
┌──────────────────────────────────────────────┐
│            Microsoft Teams Tab               │
│  ┌────────────────────────────────────────┐  │
│  │   Standalone Chat UI                   │  │
│  │   (GitHub Pages — static HTML/CSS/JS)  │  │
│  │                                        │  │
│  │   POST /message ──────────────────┐    │  │
│  │   GET  /status  ──────────────────┤    │  │
│  └───────────────────────────────────┼────┘  │
└──────────────────────────────────────┼───────┘
                                       │
                                       ▼
              ┌─────────────────────────────────┐
              │     ServiceNow (ven08793)       │
              │  Scripted REST API              │
              │  → NowLLM Orchestrator          │
              │  → ReAct Loop + ToolRouter      │
              │  → Domain Handlers              │
              │  → AgentLearning Memory         │
              └─────────────────────────────────┘
```

**No portal iframe. No session cookies. No CSP changes needed.**

---

## Quick Start

### Prerequisites

- GitHub account (free — sign up at github.com with your Microsoft account)
- ServiceNow admin access to instance `ven08793`
- Microsoft Teams

### Step 1: Deploy Frontend to GitHub Pages

1. Create a new GitHub repository named `keenstack-agent`
2. Push these files to the repo:
   ```
   index.html
   styles.css
   app.js
   color.png
   outline.png
   ```
3. Go to repo **Settings → Pages**
4. Source: **Deploy from a branch**
5. Branch: **main**, folder: **/ (root)**
6. Click Save
7. Wait ~60 seconds — site is live at `https://YOUR_USERNAME.github.io/keenstack-agent/`

### Step 2: Configure ServiceNow CORS

1. Go to **ServiceNow → System Definition → Scripts - Background**
2. Open `servicenow/configure_cors.js`
3. Replace `YOUR_GITHUB_USERNAME` with your actual GitHub username
4. Click **Run**

### Step 3: Update & Build Teams Package

1. Edit `manifest.json` — replace `YOUR_GITHUB_USERNAME` with your GitHub username
2. Zip the package:
   ```powershell
   Compress-Archive -Path manifest.json, color.png, outline.png -DestinationPath keenstack-teams-app.zip -Force
   ```

### Step 4: Install in Teams

1. Open **Microsoft Teams**
2. **Apps → Manage your apps → Upload a custom app**
3. Select `keenstack-teams-app.zip`
4. Click **Add**
5. Agent appears in sidebar — click to open

### Step 5: Enter API Secret

On first load, the app prompts for the bot API secret. Enter it once — it's saved in browser localStorage.

---

## File Structure

```
teams-wrapper/
├── index.html                          ← Chat UI (deployed to GitHub Pages)
├── styles.css                          ← KeenStack design system
├── app.js                              ← Chat logic + API client
├── color.png                           ← Teams icon 192×192
├── outline.png                         ← Teams icon 32×32
├── manifest.json                       ← Teams app manifest
├── keenstack-teams-app.zip             ← Deployable Teams package
├── servicenow/
│   ├── configure_cors.js               ← CORS rule for GitHub Pages
│   ├── check_iframe_settings.js        ← (legacy — for reference)
│   └── enable_teams_iframe.js          ← (legacy — for reference)
└── docs/
    ├── sso_setup.md
    ├── security_checklist.md
    └── demo_script.md
```

---

## Features

| Feature | Status |
|---------|--------|
| Chat send/receive (POST + poll GET) | ✅ |
| Planning Mode toggle | ✅ |
| Execute Plan button | ✅ |
| History drawer (localStorage) | ✅ |
| Notify me when done (browser notifications) | ✅ |
| Token/tool/time metrics | ✅ |
| Feedback buttons (thumbs up/down) | ✅ |
| Teams SDK (theme detection) | ✅ |
| Quick-action chips (welcome screen) | ✅ |
| CMDB CSV export | 🔜 v1.1 |

---

## Why No Portal?

| Portal Iframe Approach | Standalone Frontend |
|------------------------|-------------------|
| ❌ Session timeouts | ✅ API tokens — no sessions |
| ❌ CSP/X-Frame-Options config | ✅ No CSP changes needed |
| ❌ Cross-origin cookie issues | ✅ No cookies — Bearer auth |
| ❌ Login prompts in iframe | ✅ One-time secret entry |
| ❌ Full Angular framework loads | ✅ Lightweight vanilla JS |
| ❌ ServiceNow portal rendering | ✅ Custom premium UI |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| CORS error in console | Run `configure_cors.js` with correct GitHub username |
| "Enter API secret" keeps appearing | Check localStorage isn't being cleared |
| 401/403 from ServiceNow | Verify the bot API secret value |
| Blank page in Teams | Check `contentUrl` in manifest matches your GitHub Pages URL |
| App won't install | Validate manifest at Teams Developer Portal |
