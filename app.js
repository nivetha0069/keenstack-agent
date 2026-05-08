/* KeenStack AI Agent — Corrected Frontend Logic */
(function () {
    'use strict';

    // CONFIG — NO SECRETS HERE. Secret entered via modal.
    const CONFIG = {
        API_BASE: 'https://ven08793.service-now.com/api/kest/keen_ai_bot',
        POLL_INTERVAL: 2000,
        POLL_TIMEOUT: 90000,
        SECRET_HEADER: 'x-keen-bot-secret', // CORRECT header name
        USER_EMAIL: 'nivetha.s@keenstack.com',
        SOURCE: 'teams_tab',
        STORAGE_KEYS: { secret: 'ks_secret', history: 'ks_history', session: 'ks_session', lastRecord: 'ks_last_record' },
    };

    const state = {
        sessionId: null, conversationId: null, messages: [],
        planningMode: false, notifyEnabled: false, polling: false,
        currentPendingPlan: null, history: [], teamsMode: false,
        notifiedConversations: new Set(), lastRecord: null,
    };

    const $ = (s) => document.querySelector(s);
    const dom = {};

    function cacheDom() {
        ['chatArea','messagesContainer','welcomeScreen','typingIndicator','messageInput',
         'sendBtn','planningModeToggle','notifyToggle','connectionStatus','historyDrawer',
         'historyList','historyToggleBtn','historyCloseBtn','newChatBtn','clearHistoryBtn',
         'overlay','toastContainer','secretModal','secretInput','secretSaveBtn','settingsBtn',
         'contextBar','contextRecord','clearContextBtn'
        ].forEach(id => { dom[id] = $('#' + id); });
    }

    // SESSION ID — stable UUID in localStorage
    function initSession() {
        state.sessionId = localStorage.getItem(CONFIG.STORAGE_KEYS.session);
        if (!state.sessionId) {
            state.sessionId = crypto.randomUUID ? crypto.randomUUID() : 'ses-' + Date.now() + '-' + Math.random().toString(36).slice(2);
            localStorage.setItem(CONFIG.STORAGE_KEYS.session, state.sessionId);
        }
    }

    // SECRET MODAL — never hardcoded
    function checkSecret() {
        const saved = localStorage.getItem(CONFIG.STORAGE_KEYS.secret);
        if (saved) { dom.secretModal.style.display = 'none'; return; }
        dom.secretModal.style.display = 'flex';
    }
    function getSecret() { return localStorage.getItem(CONFIG.STORAGE_KEYS.secret) || ''; }
    function resetSecret() {
        if (confirm('Clear stored secret? You will need to re-enter it.')) {
            localStorage.removeItem(CONFIG.STORAGE_KEYS.secret);
            dom.secretModal.style.display = 'flex';
            dom.secretInput.value = '';
        }
    }
    function saveSecret() {
        const v = dom.secretInput.value.trim();
        if (!v) return;
        localStorage.setItem(CONFIG.STORAGE_KEYS.secret, v);
        dom.secretModal.style.display = 'none';
        dom.messageInput.focus();
    }

    // INIT
    function init() {
        cacheDom();
        initSession();
        checkSecret();
        loadHistory();
        loadContext();
        bindEvents();
        initTeams();
        renderHistory();
    }

    function bindEvents() {
        dom.sendBtn.addEventListener('click', handleSend);
        dom.messageInput.addEventListener('input', handleInputChange);
        dom.messageInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (dom.messageInput.value.trim()) handleSend(); } });
        dom.planningModeToggle.addEventListener('change', () => { state.planningMode = dom.planningModeToggle.checked; });
        dom.notifyToggle.addEventListener('change', () => { state.notifyEnabled = dom.notifyToggle.checked; if (state.notifyEnabled && Notification.permission === 'default') Notification.requestPermission(); });
        dom.historyToggleBtn.addEventListener('click', () => toggleDrawer(true));
        dom.historyCloseBtn.addEventListener('click', () => toggleDrawer(false));
        dom.overlay.addEventListener('click', () => toggleDrawer(false));
        dom.newChatBtn.addEventListener('click', startNewChat);
        dom.clearHistoryBtn.addEventListener('click', clearAllHistory);
        dom.secretSaveBtn.addEventListener('click', saveSecret);
        dom.secretInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveSecret(); });
        dom.settingsBtn.addEventListener('click', resetSecret);
        dom.clearContextBtn.addEventListener('click', clearRecordContext);
        document.querySelectorAll('.chip').forEach(c => { c.addEventListener('click', () => { dom.messageInput.value = c.dataset.message; handleInputChange(); handleSend(); }); });
    }

    function handleInputChange() { dom.sendBtn.disabled = !dom.messageInput.value.trim(); dom.messageInput.style.height = 'auto'; dom.messageInput.style.height = Math.min(dom.messageInput.scrollHeight, 120) + 'px'; }

    // PLANNING MODE — wrap message text (server doesn't use planning_mode field)
    function wrapPlanningMessage(text) {
        return 'PLANNING MODE:\nDo not execute any write actions.\nDo not create, update, delete, close, resolve, or modify any ServiceNow record.\nReturn a clear step-by-step execution plan only.\nClassify each step as READ-ONLY, WRITE ACTION, or NEEDS APPROVAL.\nMention risks, required approvals, and expected output.\n\nUser request:\n' + text;
    }

    // READ-ONLY detection — don't force planning for these
    const READ_ONLY_PATTERNS = [/search\s+kb/i, /find\s+(knowledge|kb)/i, /show\s+(active|open|my)/i, /list\s+(active|open|my)/i, /what\s+depends/i, /lookup\s+ci/i, /get\s+incident/i, /analyze\s+depend/i, /summarize/i];
    function isReadOnly(text) { return READ_ONLY_PATTERNS.some(p => p.test(text)); }

    // EXECUTE PLAN detection
    const PLAN_INDICATORS = [/draft change details/i, /draft incident details/i, /details i need to update/i, /click execute/i, /reply execute/i];
    function isActionablePlan(text) { return PLAN_INDICATORS.some(p => p.test(text)); }

    function buildExecuteMessage(originalReq, planText) {
        return 'APPROVED PLANNING EXECUTION REQUEST:\nThe user approved the generated plan/details and clicked EXECUTE.\nExecute the task using the approved details below.\nDo not ask for an incident number unless the approved task is specifically an incident update.\nIf this is a change request, create the change request using the draft change details below.\n\nOriginal user request:\n' + originalReq + '\n\nApproved generated plan/details:\n' + planText;
    }

    // CONTEXT HANDLING
    function loadContext() {
        try { state.lastRecord = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.lastRecord)) || null; } catch(e) { state.lastRecord = null; }
        updateContextBar();
    }
    function updateContextBar() {
        if (state.lastRecord) {
            dom.contextBar.classList.remove('hidden');
            dom.contextRecord.textContent = state.lastRecord.number;
        } else {
            dom.contextBar.classList.add('hidden');
        }
    }
    function clearRecordContext() {
        state.lastRecord = null;
        localStorage.removeItem(CONFIG.STORAGE_KEYS.lastRecord);
        updateContextBar();
    }
    function extractRecordContextFromResponse(text) {
        if (!text) return;
        const matches = [...text.matchAll(/(INC|CHG)\d{7,}/g)];
        if (matches.length > 0) {
            const match = matches[matches.length - 1][0];
            state.lastRecord = {
                type: match.startsWith('INC') ? 'incident' : 'change request',
                number: match,
                timestamp: Date.now()
            };
            localStorage.setItem(CONFIG.STORAGE_KEYS.lastRecord, JSON.stringify(state.lastRecord));
            updateContextBar();
        }
    }
    function hasRecordNumber(text) { return /(INC|CHG)\d{7,}/i.test(text); }
    function isFollowUpWriteRequest(text) {
        const lower = text.toLowerCase();
        return ['update', 'set', 'change ', 'add work note', 'assign', 'resolve', 'close'].some(kw => lower.includes(kw));
    }
    function contextualizeUserMessage(text) {
        if (hasRecordNumber(text)) return { text, rewritten: false };
        if (!state.lastRecord) return { text, rewritten: false };
        if (!isFollowUpWriteRequest(text)) return { text, rewritten: false };

        const num = state.lastRecord.number;
        const t = state.lastRecord.type;
        let newText = `Update ${t} ${num}. `;

        if (t === 'incident') {
            if (/urgency|impact|priority/i.test(text)) newText += `Set ${text.replace(/^(set|update|change)\s+/i, '')}`;
            else if (/work note|note/i.test(text)) newText += `Add work note: ` + text.replace(/^(add\s*work\s*note|add\s*note|work\s*note)\s*(:|-)?\s*/i, "");
            else if (/assign/i.test(text)) newText += `Assign ` + text.replace(/^assign\s*/i, "");
            else newText += text;
        } else {
            newText += text;
        }
        return { text: newText, rewritten: true };
    }

    // SEND
    async function handleSend() {
        let text = dom.messageInput.value.trim();
        if (!text || state.polling) return;
        
        // Clear pending plan on new normal message
        state.currentPendingPlan = null;

        const ctx = contextualizeUserMessage(text);
        addMessage('user', text, { contextHint: ctx.rewritten ? `Sent with context: ${state.lastRecord.number}` : null });
        
        dom.messageInput.value = ''; dom.messageInput.style.height = 'auto'; dom.sendBtn.disabled = true;
        hideWelcome(); showTyping(true);

        // Wrap with planning instructions if planning mode ON and not read-only
        let apiMessage = ctx.text;
        if (state.planningMode && !isReadOnly(ctx.text)) { apiMessage = wrapPlanningMessage(ctx.text); }

        setStatus('processing', 'Sending...');

        try {
            const body = { message: apiMessage, user_email: CONFIG.USER_EMAIL, session_id: state.sessionId, source: CONFIG.SOURCE };
            const res = await apiPost('/message', body);
            if (res && res.result && res.result.conversation_id) {
                state.conversationId = res.result.conversation_id;
                startPolling(ctx.text); // Pass contextual text to startPolling
            } else { throw new Error('No conversation_id returned'); }
        } catch (err) { showTyping(false); addMessage('agent', '⚠️ Failed to send.\n`' + (err.message || err) + '`'); setStatus('error', 'Error'); }
    }

    // EXECUTE PLAN
    async function executePlan() {
        if (!state.currentPendingPlan) {
            showToast('No pending plan to execute.', 'error');
            return;
        }
        
        const execMsg = buildExecuteMessage(state.currentPendingPlan.originalUserRequest, state.currentPendingPlan.assistantPlanText);
        addMessage('user', '▶ Execute Plan');
        showTyping(true);
        setStatus('processing', 'Executing...');
        
        // Clear pending plan after Execute is clicked
        const originalReq = state.currentPendingPlan.originalUserRequest;
        state.currentPendingPlan = null;
        
        try {
            const body = { message: execMsg, user_email: CONFIG.USER_EMAIL, session_id: state.sessionId, source: CONFIG.SOURCE };
            const res = await apiPost('/message', body);
            if (res && res.result && res.result.conversation_id) { state.conversationId = res.result.conversation_id; startPolling(originalReq); }
            else { throw new Error('No conversation_id'); }
        } catch (err) { showTyping(false); addMessage('agent', '⚠️ Execution failed.\n`' + (err.message || err) + '`'); setStatus('error', 'Error'); }
    }

    // POLLING
    function startPolling(originalReq) { state.polling = true; state.pollStart = Date.now(); setStatus('processing', 'Agent thinking...'); poll(originalReq); }
    async function poll(originalReq) {
        if (!state.polling) return;
        if (Date.now() - state.pollStart > CONFIG.POLL_TIMEOUT) { state.polling = false; showTyping(false); addMessage('agent', '⚠️ Request timed out.'); setStatus('error', 'Timeout'); return; }
        try {
            const res = await apiGet('/status?conversation_id=' + encodeURIComponent(state.conversationId));
            const d = res.result || res;
            if (d.status === 'complete' || d.status === 'completed') { state.polling = false; showTyping(false); handleResponse(d, originalReq); setStatus('ready', 'Online'); }
            else if (d.status === 'error') { state.polling = false; showTyping(false); addMessage('agent', '⚠️ ' + (d.error_message || 'Agent error.')); setStatus('error', 'Error'); }
            else { state.pollTimer = setTimeout(() => poll(originalReq), CONFIG.POLL_INTERVAL); }
        } catch (err) { state.polling = false; showTyping(false); addMessage('agent', '⚠️ Polling error.\n`' + (err.message || err) + '`'); setStatus('error', 'Error'); }
    }

    // HANDLE RESPONSE
    function handleResponse(d, originalReq) {
        const text = d.agent_response || 'No response.';
        const parsed = parseResponseData(d.response_data);
        const toolCalls = parseToolCalls(d.tool_calls, parsed);
        const metrics = buildMetrics(d, parsed);
        const showExec = isActionablePlan(text);

        extractRecordContextFromResponse(text);

        if (showExec) {
            state.currentPendingPlan = {
                originalUserRequest: originalReq,
                assistantPlanText: text,
                conversationId: state.conversationId,
                timestamp: Date.now()
            };
        } else {
            state.currentPendingPlan = null;
        }

        addMessage('agent', text, { metrics, toolCalls, showExecute: showExec });

        // Notifications
        if (state.notifyEnabled && !state.notifiedConversations.has(state.conversationId)) {
            state.notifiedConversations.add(state.conversationId);
            fireNotification(text);
        }
        saveCurrentChat();
    }

    function parseResponseData(rd) {
        if (!rd) return {};
        if (typeof rd === 'string') { try { return JSON.parse(rd); } catch (e) { return {}; } }
        return rd;
    }
    function parseToolCalls(tc, parsed) {
        let calls = tc || (parsed && parsed.toolCalls) || null;
        if (typeof calls === 'string') { try { calls = JSON.parse(calls); } catch (e) { return null; } }
        return calls;
    }
    function buildMetrics(d, parsed) {
        const ts = (parsed && parsed.tokenStats) || {};
        return {
            time: d.execution_time_ms ? (d.execution_time_ms / 1000).toFixed(1) + 's' : null,
            totalTokens: ts.total_tokens || null,
            promptTokens: ts.total_prompt_tokens || null,
            responseTokens: ts.total_response_tokens || null,
            llmCalls: ts.llm_calls || null,
            toolsSent: ts.tools_sent || null,
            toolCount: Array.isArray(d.tool_calls) ? d.tool_calls.length : null,
        };
    }
    function extractRecord(text) { const m = text.match(/(INC\d{7,}|CHG\d{7,})/); return m ? m[1] : null; }

    // RENDER MESSAGE
    function addMessage(role, text, opts = {}) {
        state.messages.push({ role, text, time: new Date(), ...opts });
        renderMessage({ role, text, time: new Date(), ...opts });
        scrollToBottom();
    }
    function renderMessage(msg) {
        const row = document.createElement('div'); row.className = 'message-row ' + msg.role;
        const avatar = document.createElement('div'); avatar.className = 'msg-avatar';
        avatar.innerHTML = msg.role === 'agent' ? '<img class="ksx-agent-logo-avatar" src="keenstack_ai_logo.svg?v=1777277449429" alt="KeenStack AI">' : '<span>👤</span>';
        const body = document.createElement('div'); body.className = 'msg-body';
        const bubble = document.createElement('div'); bubble.className = 'msg-bubble'; bubble.innerHTML = formatText(msg.text);
        body.appendChild(bubble);

        // Tool calls (collapsible)
        if (msg.toolCalls && Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
            const details = document.createElement('details'); details.className = 'tool-calls-section';
            details.innerHTML = '<summary>🔧 Tool Calls (' + msg.toolCalls.length + ')</summary><div class="tool-calls-body">' +
                msg.toolCalls.map(tc => '<div class="tool-call-item"><strong>' + esc(tc.tool || tc.name || 'tool') + '</strong>' + (tc.params ? '<pre>' + esc(typeof tc.params === 'string' ? tc.params : JSON.stringify(tc.params, null, 2)) + '</pre>' : '') + '</div>').join('') + '</div>';
            body.appendChild(details);
        }

        // Metrics
        if (msg.metrics) {
            const bar = document.createElement('div'); bar.className = 'metrics-bar';
            const m = msg.metrics;
            if (m.time) bar.innerHTML += pill('⏱', m.time);
            if (m.totalTokens) bar.innerHTML += pill('⚡', m.totalTokens + ' tok');
            if (m.toolCount) bar.innerHTML += pill('🔧', m.toolCount + ' tools');
            if (m.llmCalls) bar.innerHTML += pill('🤖', m.llmCalls + ' LLM');
            body.appendChild(bar);
        }

        // Execute Plan button
        if (msg.showExecute) {
            const btn = document.createElement('button'); btn.className = 'execute-plan-btn'; btn.textContent = '▶ Execute Plan';
            btn.addEventListener('click', () => { btn.disabled = true; btn.textContent = 'Executing...'; executePlan(); });
            body.appendChild(btn);
        }

        // Context Hint
        if (msg.contextHint) {
            const ch = document.createElement('div'); ch.className = 'msg-context-hint'; ch.textContent = msg.contextHint;
            body.appendChild(ch);
        }

        // Timestamp
        const meta = document.createElement('div'); meta.className = 'msg-meta'; meta.textContent = formatTime(msg.time);
        body.appendChild(meta);

        // Feedback (agent only, not errors)
        if (msg.role === 'agent' && !msg.text.startsWith('⚠️')) {
            const fb = document.createElement('div'); fb.className = 'feedback-row';
            fb.innerHTML = '<button class="feedback-btn" data-fb="up" title="Good">👍</button><button class="feedback-btn" data-fb="down" title="Bad">👎</button>';
            fb.querySelectorAll('.feedback-btn').forEach(b => { b.addEventListener('click', function() {
                fb.querySelectorAll('.feedback-btn').forEach(x => x.classList.remove('selected'));
                this.classList.add('selected');
                // TODO: Send feedback to ServiceNow when feedback API endpoint is implemented
                showToast(this.dataset.fb === 'up' ? 'Thanks!' : "We'll improve.", 'success');
            }); });
            body.appendChild(fb);
        }
        row.appendChild(avatar); row.appendChild(body); dom.messagesContainer.appendChild(row);
    }

    function pill(icon, text) { return '<span class="metric-item">' + icon + ' ' + text + '</span>'; }

    function formatText(text) {
        if (!text) return '';
        let s = esc(text);
        s = s.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
        s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
        s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        s = s.replace(/^\s*(\d+)\.\s+(.+)$/gm, '<div class="list-item"><span class="list-num">$1.</span> $2</div>');
        s = s.replace(/^\s*[-•]\s+(.+)$/gm, '<div class="list-item">• $1</div>');
        s = s.replace(/\n/g, '<br>');
        return s;
    }
    function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
    function formatTime(d) { if (!(d instanceof Date)) d = new Date(d); return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

    // UI HELPERS
    function hideWelcome() { if (dom.welcomeScreen) dom.welcomeScreen.style.display = 'none'; }
    function showTyping(show) { dom.typingIndicator.classList.toggle('hidden', !show); if (show) scrollToBottom(); }
    function scrollToBottom() { requestAnimationFrame(() => { dom.chatArea.scrollTop = dom.chatArea.scrollHeight; }); }
    function setStatus(type, text) {
        const dot = dom.connectionStatus.querySelector('.status-dot');
        dot.className = 'status-dot ' + (type === 'error' ? 'red' : type === 'processing' ? 'yellow' : 'green');
        dom.connectionStatus.querySelector('.status-text').textContent = text;
    }
    function showToast(msg, type) { const t = document.createElement('div'); t.className = 'toast ' + (type||''); t.textContent = msg; dom.toastContainer.appendChild(t); setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3500); }

    // NOTIFICATIONS
    function fireNotification(text) {
        showToast('Task complete!', 'success');
        if (Notification.permission === 'granted') { new Notification('KeenStack AI task complete', { body: text.substring(0, 120), icon: 'color.png' }); }
    }

    // HISTORY
    function loadHistory() { try { state.history = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.history) || '[]'); } catch (e) { state.history = []; } }
    function saveCurrentChat() {
        if (!state.messages.length) return;
        const first = state.messages.find(m => m.role === 'user');
        const entry = { id: state.conversationId || 'local-' + Date.now(), title: first ? first.text.substring(0, 50) : 'Untitled', messages: state.messages.map(m => ({ role: m.role, text: m.text, time: m.time })), updated: new Date().toISOString(), session_id: state.sessionId };
        const idx = state.history.findIndex(h => h.id === entry.id);
        if (idx >= 0) state.history[idx] = entry; else state.history.unshift(entry);
        if (state.history.length > 50) state.history = state.history.slice(0, 50);
        localStorage.setItem(CONFIG.STORAGE_KEYS.history, JSON.stringify(state.history));
        renderHistory();
    }
    function renderHistory() {
        if (!dom.historyList) return;
        if (!state.history.length) { dom.historyList.innerHTML = '<div class="history-empty">No conversations yet</div>'; return; }
        dom.historyList.innerHTML = state.history.map((h, i) => '<div class="history-item' + (state.conversationId === h.id ? ' active' : '') + '" data-idx="' + i + '"><div class="history-item-title">' + esc(h.title) + '</div><div class="history-item-date">' + new Date(h.updated).toLocaleDateString() + '</div></div>').join('');
        dom.historyList.querySelectorAll('.history-item').forEach(item => { item.addEventListener('click', () => loadChat(parseInt(item.dataset.idx))); });
    }
    function loadChat(idx) { const e = state.history[idx]; if (!e) return; state.conversationId = e.id; state.messages = []; state.currentPendingPlan = null; dom.messagesContainer.innerHTML = ''; hideWelcome(); e.messages.forEach(m => addMessage(m.role, m.text)); toggleDrawer(false); }
    function startNewChat() { 
        saveCurrentChat(); 
        state.conversationId = null; 
        state.sessionId = crypto.randomUUID ? crypto.randomUUID() : 'ses-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        localStorage.setItem(CONFIG.STORAGE_KEYS.session, state.sessionId);
        state.messages = []; 
        state.currentPendingPlan = null; 
        clearRecordContext();
        dom.messagesContainer.innerHTML = ''; 
        if (dom.welcomeScreen) dom.welcomeScreen.style.display = ''; 
        toggleDrawer(false); 
        dom.messageInput.focus(); 
    }
    function clearAllHistory() { if (!confirm('Clear all chat history?')) return; state.history = []; localStorage.removeItem(CONFIG.STORAGE_KEYS.history); renderHistory(); showToast('History cleared', 'success'); }
    function toggleDrawer(open) { dom.historyDrawer.classList.toggle('open', open); dom.overlay.classList.toggle('visible', open); }

    // API CLIENT — uses x-keen-bot-secret header
    async function apiPost(path, body) {
        const r = await fetch(CONFIG.API_BASE + path, { method: 'POST', headers: buildHeaders(), body: JSON.stringify(body) });
        if (!r.ok) throw new Error('API ' + r.status + ': ' + r.statusText);
        return r.json();
    }
    async function apiGet(path) {
        const r = await fetch(CONFIG.API_BASE + path, { method: 'GET', headers: buildHeaders() });
        if (!r.ok) throw new Error('API ' + r.status + ': ' + r.statusText);
        return r.json();
    }
    function buildHeaders() {
        const h = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
        const secret = getSecret();
        if (secret) h[CONFIG.SECRET_HEADER] = secret;
        // PRODUCTION TODO: Replace shared secret with OAuth bearer token
        return h;
    }

    // TEAMS SDK
    function initTeams() {
        if (!window.microsoftTeams) return;
        try { microsoftTeams.app.initialize().then(() => { state.teamsMode = true; return microsoftTeams.app.getContext(); }).then(ctx => { const t = (ctx.app && ctx.app.theme) || 'dark'; document.body.classList.add(t === 'default' ? 'teams-theme-light' : 'teams-theme-' + t); microsoftTeams.app.registerOnThemeChangeHandler(th => { document.body.className = ''; document.body.classList.add(th === 'default' ? 'teams-theme-light' : 'teams-theme-' + th); }); microsoftTeams.app.notifySuccess(); }).catch(() => {}); } catch (e) {}
    }

    // BOOT
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
