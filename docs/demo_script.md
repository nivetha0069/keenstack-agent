# Demo Script — KeenStack AI Agent in Microsoft Teams

## Pre-Demo Setup

1. Ensure the Teams app is sideloaded and visible in the sidebar
2. Ensure ServiceNow CORS is configured (`configure_cors.js`)
3. Ensure the API secret is entered in the app (first-launch prompt)
4. Clear chat history for a clean demo (or keep it to show history feature)
5. Pin the KeenStack AI Agent app in the Teams sidebar

---

## Demo Flow

### 1. Open Microsoft Teams

> "Let me show you the KeenStack AI Agent running natively inside Microsoft Teams."

- Open Teams (desktop app preferred)
- Point out the KeenStack AI Agent icon in the left sidebar

### 2. Launch the Agent

- Click the **KeenStack AI Agent** app
- The chat UI loads instantly — no ServiceNow portal, no login page

> "This is a standalone chat interface. It talks directly to our ServiceNow
> AI agent via REST API. No portal embedding, no session timeouts,
> no middleware."

### 3. Show the Welcome Screen

- Point out the quick-action chips: Create Incident, CMDB Dependencies, Search KB, My Incidents

> "Users get one-click shortcuts for common tasks."

### 4. Basic Interaction

- Click the **"Create Incident"** chip (or type: "hey")
- Agent responds

> "The agent is fully conversational. It's powered by our NowLLM
> Orchestrator running inside ServiceNow."

### 5. Create an Incident

- Type: **"create a P3 incident for payment gateway latency"**
- Agent creates the incident and returns the INC number
- Point out the **metrics bar** (tokens, tools, time)

> "The agent directly creates incidents in ServiceNow. You can see the
> execution metrics — tokens used, tools called, time taken."

### 6. Planning Mode

- Toggle **Plan** ON (top right)
- Note the **"Planning Mode"** badge appears at the bottom
- Type: **"create a change request for database migration"**
- Agent returns a structured plan with an **Execute Plan** button

> "In Planning Mode, the agent doesn't execute immediately. It shows
> you what it plans to do — for review and approval."

### 7. Execute Plan

- Review the plan displayed
- Click **▶ Execute Plan**
- Agent executes and confirms

> "Once approved, one click executes the entire plan. Full audit trail
> in ServiceNow."

### 8. Feedback

- Point out the **👍 👎** buttons on agent responses
- Click thumbs up on a good response

> "Every response can be rated. This feeds into our AgentLearning
> memory system for continuous improvement."

### 9. Notifications

- Toggle **Notify** ON
- Type a query
- When response arrives, browser notification appears

> "For longer-running tasks, the agent notifies you when done.
> You can keep working in Teams."

### 10. History

- Click the **☰** hamburger menu (top left)
- History drawer slides in showing past conversations
- Click a past conversation to reload it
- Click **+ New Chat** to start fresh

> "Full conversation history, persisted locally. Pick up where you left off."

### 11. Mobile (Optional)

- Show the same tab on Teams mobile

> "Same experience on mobile. Works for field technicians and on-call
> engineers."

---

## Key Talking Points

| Point | Detail |
|-------|--------|
| **Zero Azure hosting** | Frontend on GitHub Pages (free). Backend on ServiceNow. No compute costs. |
| **No portal, no iframe** | Standalone app → REST API. No session timeouts, no CSP issues. |
| **All logic in ServiceNow** | Orchestrator, tools, handlers, memory — all native ServiceNow. |
| **Instant deployment** | Sideload in 60 seconds. Org-wide via Teams Admin Center. |
| **Planning + approval** | Agent shows plan before executing. Change management friendly. |
| **Reusable API** | Same REST API can power other apps (referral app, Slack, etc.). |
| **Full audit trail** | Every action logged in ServiceNow with sys_id, user, timestamp. |

---

## FAQ

**Q: "Does this require any Azure resources?"**
> No. Zero Azure compute. The frontend is static HTML on GitHub Pages. All
> processing happens in ServiceNow.

**Q: "Is this secure?"**
> Yes. ServiceNow ACLs enforce access control. API calls use authenticated
> headers. No data stored outside ServiceNow (except chat display in browser).

**Q: "Can we roll this out to all users?"**
> Yes. Upload to Teams Admin Center, set availability policy — every user
> in the org sees it.

**Q: "What about the referral app?"**
> The same ServiceNow REST API can be called from any frontend. The referral
> app can integrate the same agent capabilities via the same endpoints.

**Q: "What if ServiceNow is down?"**
> Same as any ServiceNow outage. The chat UI loads (it's on GitHub Pages),
> but API calls will fail gracefully with an error message.
