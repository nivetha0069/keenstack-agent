/* ============================================================
   KeenStack AI Agent — App Logic
   Standalone chat frontend → ServiceNow REST API
   ============================================================ */

(function () {
    'use strict';

    // ============================================================
    // CONFIG
    // ============================================================
    const CONFIG = {
        API_BASE: 'https://ven08793.service-now.com/api/kest/keen_ai_bot',
        POLL_INTERVAL: 2000,
        POLL_MAX: 150,       // max polls (~5 min)
        SECRET_HEADER: 'X-Bot-Secret',
        SECRET_VALUE: '',    // Set via setSecret() or prompt
        STORAGE_KEY: 'keenstack_history',
        SECRET_STORAGE: 'keenstack_secret',
    };

    // ============================================================
    // STATE
    // ============================================================
    const state = {
        conversationId: null,
        messages: [],
        planningMode: false,
        notifyEnabled: false,
        polling: false,
        pollTimer: null,
        pollCount: 0,
        pendingPlan: null,
        history: [],
        activeHistoryIdx: -1,
        teamsMode: false,
    };

    // ============================================================
    // DOM REFS
    // ============================================================
    const $ = (sel) => document.querySelector(sel);
    const dom = {};

    function cacheDom() {
        dom.chatArea = $('#chatArea');
        dom.messagesContainer = $('#messagesContainer');
        dom.welcomeScreen = $('#welcomeScreen');
        dom.typingIndicator = $('#typingIndicator');
        dom.messageInput = $('#messageInput');
        dom.sendBtn = $('#sendBtn');
        dom.planningToggle = $('#planningModeToggle');
        dom.notifyToggle = $('#notifyToggle');
        dom.planningBadge = $('#planningBadge');
        dom.connectionStatus = $('#connectionStatus');
        dom.historyDrawer = $('#historyDrawer');
        dom.historyList = $('#historyList');
        dom.historyToggleBtn = $('#historyToggleBtn');
        dom.historyCloseBtn = $('#historyCloseBtn');
        dom.newChatBtn = $('#newChatBtn');
        dom.overlay = $('#overlay');
        dom.toastContainer = $('#toastContainer');
    }

    // ============================================================
    // INIT
    // ============================================================
    function init() {
        cacheDom();
        loadSecret();
        loadHistory();
        bindEvents();
        initTeams();
        renderHistory();
        dom.messageInput.focus();
    }

    // ============================================================
    // SECRET MANAGEMENT (POC)
    // ============================================================
    function loadSecret() {
        const saved = localStorage.getItem(CONFIG.SECRET_STORAGE);
        if (saved) { CONFIG.SECRET_VALUE = saved; return; }
        promptSecret();
    }

    function promptSecret() {
        const val = prompt('Enter the KeenStack Bot API secret:');
        if (val && val.trim()) {
            CONFIG.SECRET_VALUE = val.trim();
            localStorage.setItem(CONFIG.SECRET_STORAGE, CONFIG.SECRET_VALUE);
        }
    }

    // ============================================================
    // EVENTS
    // ============================================================
    function bindEvents() {
        dom.sendBtn.addEventListener('click', handleSend);
        dom.messageInput.addEventListener('input', handleInputChange);
        dom.messageInput.addEventListener('keydown', handleInputKey);
        dom.planningToggle.addEventListener('change', handlePlanningToggle);
        dom.notifyToggle.addEventListener('change', handleNotifyToggle);
        dom.historyToggleBtn.addEventListener('click', () => toggleDrawer(true));
        dom.historyCloseBtn.addEventListener('click', () => toggleDrawer(false));
        dom.overlay.addEventListener('click', () => toggleDrawer(false));
        dom.newChatBtn.addEventListener('click', startNewChat);
        document.querySelectorAll('.chip').forEach(chip => {
            chip.addEventListener('click', () => {
                dom.messageInput.value = chip.dataset.message;
                handleInputChange();
                handleSend();
            });
        });
    }

    function handleInputChange() {
        const hasText = dom.messageInput.value.trim().length > 0;
        dom.sendBtn.disabled = !hasText;
        autoResizeInput();
    }

    function handleInputKey(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (dom.messageInput.value.trim()) handleSend();
        }
    }

    function autoResizeInput() {
        dom.messageInput.style.height = 'auto';
        dom.messageInput.style.height = Math.min(dom.messageInput.scrollHeight, 120) + 'px';
    }

    function handlePlanningToggle() {
        state.planningMode = dom.planningToggle.checked;
        dom.planningBadge.classList.toggle('hidden', !state.planningMode);
    }

    function handleNotifyToggle() {
        state.notifyEnabled = dom.notifyToggle.checked;
        if (state.notifyEnabled && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }

    // ============================================================
    // SEND MESSAGE
    // ============================================================
    async function handleSend() {
        const text = dom.messageInput.value.trim();
        if (!text || state.polling) return;

        addMessage('user', text);
        dom.messageInput.value = '';
        dom.messageInput.style.height = 'auto';
        dom.sendBtn.disabled = true;
        hideWelcome();
        showTyping(true);
        setStatus('processing', 'Sending...');

        try {
            const payload = {
                message: text,
                planning_mode: state.planningMode,
            };
            if (state.conversationId) payload.conversation_id = state.conversationId;

            const res = await apiPost('/message', payload);
            if (res && res.result && res.result.conversation_id) {
                state.conversationId = res.result.conversation_id;
                startPolling();
            } else {
                throw new Error('No conversation_id returned');
            }
        } catch (err) {
            showTyping(false);
            addMessage('agent', '⚠️ Failed to send message. Check your connection and API secret.\n\n`' + (err.message || err) + '`');
            setStatus('error', 'Error');
        }
    }

    // ============================================================
    // EXECUTE PLAN
    // ============================================================
    async function executePlan(planId) {
        const btn = document.querySelector(`[data-plan-id="${planId}"]`);
        if (btn) { btn.disabled = true; btn.textContent = 'Executing...'; }

        showTyping(true);
        setStatus('processing', 'Executing plan...');

        try {
            const payload = {
                message: '__execute_plan__',
                conversation_id: state.conversationId,
                execute_plan: true,
            };
            const res = await apiPost('/message', payload);
            if (res && res.result && res.result.conversation_id) {
                state.conversationId = res.result.conversation_id;
                startPolling();
            } else {
                throw new Error('No conversation_id returned for plan execution');
            }
        } catch (err) {
            showTyping(false);
            addMessage('agent', '⚠️ Plan execution failed.\n\n`' + (err.message || err) + '`');
            setStatus('error', 'Error');
            if (btn) { btn.disabled = false; btn.textContent = '▶ Execute Plan'; }
        }
    }

    // ============================================================
    // POLLING
    // ============================================================
    function startPolling() {
        state.polling = true;
        state.pollCount = 0;
        setStatus('processing', 'Agent thinking...');
        poll();
    }

    async function poll() {
        if (!state.polling) return;
        state.pollCount++;

        if (state.pollCount > CONFIG.POLL_MAX) {
            state.polling = false;
            showTyping(false);
            addMessage('agent', '⚠️ Request timed out after ' + Math.round(CONFIG.POLL_MAX * CONFIG.POLL_INTERVAL / 1000) + 's. The agent may still be processing.');
            setStatus('error', 'Timeout');
            return;
        }

        try {
            const res = await apiGet('/status?conversation_id=' + encodeURIComponent(state.conversationId));
            const data = res.result || res;

            if (data.status === 'complete' || data.status === 'completed' || data.agent_response) {
                state.polling = false;
                showTyping(false);
                handleAgentResponse(data);
                setStatus('ready', 'Ready');
            } else {
                const statusText = data.status || 'processing';
                setStatus('processing', capitalize(statusText) + '...');
                state.pollTimer = setTimeout(poll, CONFIG.POLL_INTERVAL);
            }
        } catch (err) {
            state.polling = false;
            showTyping(false);
            addMessage('agent', '⚠️ Polling error.\n\n`' + (err.message || err) + '`');
            setStatus('error', 'Error');
        }
    }

    // ============================================================
    // HANDLE AGENT RESPONSE
    // ============================================================
    function handleAgentResponse(data) {
        const responseText = data.agent_response || data.response || data.message || 'No response received.';
        const metrics = extractMetrics(data);
        const plan = data.plan || data.proposed_plan || null;
        const msgId = 'msg-' + Date.now();

        addMessage('agent', responseText, { metrics, plan, msgId });

        if (state.notifyEnabled) sendNotification('KeenStack AI Agent', truncate(responseText, 100));
        saveCurrentChat();
    }

    function extractMetrics(data) {
        const m = {};
        if (data.tokens_used || data.total_tokens) m.tokens = data.tokens_used || data.total_tokens;
        if (data.tools_called || data.tool_count) m.tools = data.tools_called || data.tool_count;
        if (data.execution_time || data.elapsed_time) m.time = data.execution_time || data.elapsed_time;
        if (data.iterations) m.iterations = data.iterations;
        if (data.model) m.model = data.model;
        return Object.keys(m).length ? m : null;
    }

    // ============================================================
    // MESSAGE RENDERING
    // ============================================================
    function addMessage(role, text, opts = {}) {
        const msg = { role, text, time: new Date(), ...opts };
        state.messages.push(msg);
        renderMessage(msg);
        scrollToBottom();
    }

    function renderMessage(msg) {
        const row = document.createElement('div');
        row.className = 'message-row ' + msg.role;

        const avatar = document.createElement('div');
        avatar.className = 'msg-avatar';
        avatar.textContent = msg.role === 'agent' ? 'K' : '⚡';

        const body = document.createElement('div');
        body.className = 'msg-body';

        const bubble = document.createElement('div');
        bubble.className = 'msg-bubble';
        bubble.innerHTML = formatText(msg.text);

        body.appendChild(bubble);

        // Plan block
        if (msg.plan) {
            const planBlock = document.createElement('div');
            planBlock.className = 'plan-block';
            const planId = msg.msgId || 'plan-' + Date.now();
            planBlock.innerHTML =
                '<div class="plan-header"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> Proposed Plan</div>' +
                '<div class="plan-content">' + formatText(typeof msg.plan === 'string' ? msg.plan : JSON.stringify(msg.plan, null, 2)) + '</div>' +
                '<button class="execute-plan-btn" data-plan-id="' + planId + '">▶ Execute Plan</button>';
            body.appendChild(planBlock);
            setTimeout(() => {
                const btn = planBlock.querySelector('.execute-plan-btn');
                if (btn) btn.addEventListener('click', () => executePlan(planId));
            }, 0);
        }

        // Metrics
        if (msg.metrics) {
            const bar = document.createElement('div');
            bar.className = 'metrics-bar';
            const m = msg.metrics;
            if (m.tokens) bar.innerHTML += metricHTML('⚡', m.tokens + ' tokens');
            if (m.tools) bar.innerHTML += metricHTML('🔧', m.tools + ' tools');
            if (m.time) bar.innerHTML += metricHTML('⏱', m.time);
            if (m.iterations) bar.innerHTML += metricHTML('🔄', m.iterations + ' iters');
            if (m.model) bar.innerHTML += metricHTML('🤖', m.model);
            body.appendChild(bar);
        }

        // Meta (timestamp)
        const meta = document.createElement('div');
        meta.className = 'msg-meta';
        meta.textContent = formatTime(msg.time);
        body.appendChild(meta);

        // Feedback (agent only)
        if (msg.role === 'agent' && msg.text.indexOf('⚠️') !== 0) {
            const fb = document.createElement('div');
            fb.className = 'feedback-row';
            fb.innerHTML =
                '<button class="feedback-btn" data-fb="up" title="Good response">👍</button>' +
                '<button class="feedback-btn" data-fb="down" title="Bad response">👎</button>';
            fb.querySelectorAll('.feedback-btn').forEach(btn => {
                btn.addEventListener('click', function () {
                    fb.querySelectorAll('.feedback-btn').forEach(b => b.classList.remove('selected'));
                    this.classList.add('selected');
                    showToast(this.dataset.fb === 'up' ? 'Thanks for the feedback!' : 'Sorry about that. We\'ll improve.', 'success');
                });
            });
            body.appendChild(fb);
        }

        row.appendChild(avatar);
        row.appendChild(body);
        dom.messagesContainer.appendChild(row);
    }

    function metricHTML(icon, text) {
        return '<span class="metric-item">' + icon + ' ' + text + '</span>';
    }

    function formatText(text) {
        if (!text) return '';
        let s = escapeHTML(text);
        // Code blocks
        s = s.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
        s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
        // Bold / italic
        s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
        // Line breaks
        s = s.replace(/\n/g, '<br>');
        return s;
    }

    function escapeHTML(s) {
        const d = document.createElement('div');
        d.textContent = s;
        return d.innerHTML;
    }

    // ============================================================
    // UI HELPERS
    // ============================================================
    function hideWelcome() {
        if (dom.welcomeScreen) dom.welcomeScreen.style.display = 'none';
    }

    function showTyping(show) {
        dom.typingIndicator.classList.toggle('hidden', !show);
        if (show) scrollToBottom();
    }

    function scrollToBottom() {
        requestAnimationFrame(() => {
            dom.chatArea.scrollTop = dom.chatArea.scrollHeight;
        });
    }

    function setStatus(type, text) {
        dom.connectionStatus.className = 'connection-status ' + type;
        dom.connectionStatus.querySelector('.status-text').textContent = text;
    }

    function showToast(msg, type = '') {
        const t = document.createElement('div');
        t.className = 'toast ' + type;
        t.textContent = msg;
        dom.toastContainer.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3500);
    }

    function formatTime(d) {
        if (!(d instanceof Date)) d = new Date(d);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function truncate(s, n) { return s.length > n ? s.substring(0, n) + '...' : s; }
    function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

    // ============================================================
    // HISTORY
    // ============================================================
    function loadHistory() {
        try {
            state.history = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '[]');
        } catch (e) { state.history = []; }
    }

    function saveCurrentChat() {
        if (state.messages.length === 0) return;
        const firstUserMsg = state.messages.find(m => m.role === 'user');
        const title = firstUserMsg ? truncate(firstUserMsg.text, 50) : 'Untitled';
        const entry = {
            id: state.conversationId || 'local-' + Date.now(),
            title,
            messages: state.messages.map(m => ({ role: m.role, text: m.text, time: m.time })),
            updated: new Date().toISOString(),
        };

        const idx = state.history.findIndex(h => h.id === entry.id);
        if (idx >= 0) { state.history[idx] = entry; }
        else { state.history.unshift(entry); }

        if (state.history.length > 50) state.history = state.history.slice(0, 50);
        localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state.history));
        renderHistory();
    }

    function renderHistory() {
        if (!dom.historyList) return;
        if (state.history.length === 0) {
            dom.historyList.innerHTML = '<div class="history-empty">No conversations yet</div>';
            return;
        }
        dom.historyList.innerHTML = state.history.map((h, i) =>
            '<div class="history-item' + (state.conversationId === h.id ? ' active' : '') + '" data-idx="' + i + '">' +
            '<div class="history-item-title">' + escapeHTML(h.title) + '</div>' +
            '<div class="history-item-date">' + new Date(h.updated).toLocaleDateString() + '</div>' +
            '</div>'
        ).join('');
        dom.historyList.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => loadChat(parseInt(item.dataset.idx)));
        });
    }

    function loadChat(idx) {
        const entry = state.history[idx];
        if (!entry) return;
        state.conversationId = entry.id;
        state.messages = [];
        dom.messagesContainer.innerHTML = '';
        hideWelcome();
        entry.messages.forEach(m => addMessage(m.role, m.text));
        toggleDrawer(false);
    }

    function startNewChat() {
        saveCurrentChat();
        state.conversationId = null;
        state.messages = [];
        state.pendingPlan = null;
        dom.messagesContainer.innerHTML = '';
        if (dom.welcomeScreen) dom.welcomeScreen.style.display = '';
        toggleDrawer(false);
        dom.messageInput.focus();
    }

    function toggleDrawer(open) {
        dom.historyDrawer.classList.toggle('open', open);
        dom.overlay.classList.toggle('visible', open);
    }

    // ============================================================
    // NOTIFICATIONS
    // ============================================================
    function sendNotification(title, body) {
        if (!state.notifyEnabled) return;
        if (Notification.permission === 'granted') {
            new Notification(title, { body, icon: 'color.png' });
        }
    }

    // ============================================================
    // API CLIENT
    // ============================================================
    async function apiPost(path, body) {
        const resp = await fetch(CONFIG.API_BASE + path, {
            method: 'POST',
            headers: buildHeaders(),
            body: JSON.stringify(body),
        });
        if (!resp.ok) throw new Error('API ' + resp.status + ': ' + resp.statusText);
        return resp.json();
    }

    async function apiGet(path) {
        const resp = await fetch(CONFIG.API_BASE + path, {
            method: 'GET',
            headers: buildHeaders(),
        });
        if (!resp.ok) throw new Error('API ' + resp.status + ': ' + resp.statusText);
        return resp.json();
    }

    function buildHeaders() {
        const h = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
        if (CONFIG.SECRET_VALUE) h[CONFIG.SECRET_HEADER] = CONFIG.SECRET_VALUE;
        return h;
    }

    // ============================================================
    // TEAMS SDK
    // ============================================================
    function initTeams() {
        if (!window.microsoftTeams) return;
        try {
            microsoftTeams.app.initialize().then(() => {
                state.teamsMode = true;
                return microsoftTeams.app.getContext();
            }).then(ctx => {
                const theme = (ctx.app && ctx.app.theme) || 'dark';
                applyTeamsTheme(theme);
                microsoftTeams.app.registerOnThemeChangeHandler(applyTeamsTheme);
                microsoftTeams.app.notifySuccess();
            }).catch(() => {});
        } catch (e) {}
    }

    function applyTeamsTheme(theme) {
        document.body.classList.remove('teams-theme-dark', 'teams-theme-light', 'teams-theme-contrast');
        if (theme === 'default') document.body.classList.add('teams-theme-light');
        else document.body.classList.add('teams-theme-' + theme);
    }

    // ============================================================
    // BOOT
    // ============================================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
