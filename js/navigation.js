// ============================================================================
// SELEKTOR AKUN & NAVIGASI TAB / SIDEBAR SUB-FITUR
// ============================================================================
function renderAccountSelector(accounts, currentCfg) {
  const state = window.AppState;
  const safeCfg = (currentCfg && typeof currentCfg === 'object') ? currentCfg : {};
  state.accountsCache = Array.isArray(accounts) && accounts.length > 0
    ? accounts
    : [{
        id: safeCfg.id || state.ACTIVE_BOT_ID,
        name:
          safeCfg.account_name ||
          safeCfg.name ||
          (state.ACTIVE_BOT_ID === 'bot_utama' ? 'Akun Utama' : state.ACTIVE_BOT_ID),
        status: safeCfg.status || 'disconnected',
        waiting_count: 0
      }];

  if (!state.accountsCache.some((a) => a.id === state.ACTIVE_BOT_ID)) {
    state.ACTIVE_BOT_ID = state.accountsCache[0].id;
    try {
      localStorage.setItem(window.ACTIVE_BOT_KEY, state.ACTIVE_BOT_ID);
    } catch (_) {}
  }

  const selectEl = document.getElementById('accountSelect');
  if (selectEl) {
    selectEl.innerHTML = state.accountsCache
      .map((acc) => {
        const st = String(acc.status || 'disconnected');
        const icon = st === 'connected'
          ? '🟢'
          : (st === 'qr' || st === 'qr_ready')
            ? '🟡'
            : st === 'connecting'
              ? '🟠'
              : '⚪';
        const waitInfo = Number(acc.waiting_count || 0) > 0 ? ` [${acc.waiting_count} antre]` : '';
        const label = acc.name || acc.account_name || acc.id;
        return `<option value="${escapeHtml(acc.id)}">${icon} ${escapeHtml(label)} (${escapeHtml(acc.id)})${waitInfo}</option>`;
      })
      .join('');

    if (selectEl.value !== state.ACTIVE_BOT_ID) {
      selectEl.value = state.ACTIVE_BOT_ID;
    }
  }

  const connectedCount = state.accountsCache.filter((a) => a.status === 'connected').length;
  const summaryEl = document.getElementById('multiAccountSummaryPill');
  if (summaryEl) {
    summaryEl.textContent = `${connectedCount}/${state.accountsCache.length} Akun WA Aktif`;
  }

  const activeAcc = state.accountsCache.find((a) => a.id === state.ACTIVE_BOT_ID) || state.accountsCache[0];
  const activeName = activeAcc?.name || activeAcc?.account_name || safeCfg.account_name || state.ACTIVE_BOT_ID;
  const statusPill = document.getElementById('accountStatusPill');
  const headerSubEl = document.getElementById('activeAccountHeaderSub');
  const currentStatus = String(safeCfg.status || activeAcc?.status || 'disconnected');

  if (statusPill && headerSubEl) {
    if (currentStatus === 'connected') {
      statusPill.className = 'sync-pill ok';
      statusPill.textContent = '🟢 Terhubung';
      headerSubEl.style.color = '#16a34a';
      headerSubEl.textContent = `● Akun ID: ${state.ACTIVE_BOT_ID} • WhatsApp Terhubung ke Server & SQLite Laptop`;
    } else if (currentStatus === 'qr' || currentStatus === 'qr_ready') {
      statusPill.className = 'sync-pill ai';
      statusPill.textContent = '🟡 Menunggu Scan QR';
      headerSubEl.style.color = '#d97706';
      headerSubEl.textContent = `● Akun ID: ${state.ACTIVE_BOT_ID} • Menunggu Scan QR (Pengaturan Dashboard Tetap Aktif)`;
    } else if (currentStatus === 'connecting') {
      statusPill.className = 'sync-pill ai';
      statusPill.textContent = '🟠 Menghubungkan...';
      headerSubEl.style.color = '#d97706';
      headerSubEl.textContent = `● Akun ID: ${state.ACTIVE_BOT_ID} • Sedang Menghubungkan Sesi WhatsApp...`;
    } else {
      statusPill.className = 'sync-pill danger';
      statusPill.textContent = '⚪ Terputus';
      headerSubEl.style.color = '#64748b';
      headerSubEl.textContent = `● Akun ID: ${state.ACTIVE_BOT_ID} • WhatsApp Terputus (Pengaturan Database Tetap Aktif)`;
    }
  }

  const qrHeading = document.getElementById('qrAccountHeading');
  if (qrHeading) qrHeading.textContent = `Hubungkan WhatsApp — ${activeName}`;

  const headerTitle = document.getElementById('activeAccountHeaderTitle');
  if (headerTitle) headerTitle.textContent = `WhatsApp Bot & Broadcast — ${activeName}`;

  const storeHeading = document.getElementById('storeTabHeading');
  if (storeHeading) storeHeading.textContent = `🏪 Data Toko / Usaha — ${activeName}`;

  const storeBadge = document.getElementById('storeAccountBadge');
  if (storeBadge) storeBadge.textContent = `Akun: ${state.ACTIVE_BOT_ID}`;

  const btnDelete = document.getElementById('btnDeleteAccount');
  if (btnDelete) btnDelete.classList.toggle('hidden', state.ACTIVE_BOT_ID === 'bot_utama');
}

function focusFeatureCard(targetId, opts = {}) {
  if (!targetId) return;
  const el = document.getElementById(targetId);
  if (!el) return;
  const state = window.AppState;
  if (!state.activeFeatureByTab || typeof state.activeFeatureByTab !== 'object') state.activeFeatureByTab = {};
  const parentSection = el.closest('.tab-content');
  if (parentSection) {
    state.activeFeatureByTab[parentSection.id] = targetId;
    parentSection.querySelectorAll(':scope > .card').forEach((card) => {
      card.classList.toggle('hidden', card.id !== targetId);
    });
    renderFeatureSidebar(parentSection.id);
  } else {
    el.classList.remove('hidden');
  }
  if (opts.scroll !== false && window.innerWidth <= 880) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function switchTab(tabId) {
  const validTab = document.getElementById(tabId) ? tabId : 'tab-chat';
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isMatch = btn.dataset.tab === validTab;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
  });
  document.querySelectorAll('.tab-content').forEach((sec) => {
    const isMatch = sec.id === validTab;
    sec.classList.toggle('active', isMatch);
    sec.classList.toggle('hidden', !isMatch);
  });
  try { localStorage.setItem(window.ACTIVE_TAB_KEY, validTab); } catch (_) {}
  const state = window.AppState;
  if (!state.activeFeatureByTab || typeof state.activeFeatureByTab !== 'object') state.activeFeatureByTab = {};
  renderFeatureSidebar(validTab);
  const firstBtn = document.querySelector('#featureSidebarList .sidebar-feature-btn');
  const defaultTarget = firstBtn ? firstBtn.dataset.target : '';
  const targetFeature = state.activeFeatureByTab[validTab] || defaultTarget;
  if (targetFeature && document.getElementById(targetFeature)) {
    focusFeatureCard(targetFeature, { scroll: false });
  }
  if (typeof refreshAllStoreLivePreviews === 'function') refreshAllStoreLivePreviews();
}

function renderFeatureSidebar(activeTabId) {
  const container = document.getElementById('featureSidebarList');
  if (!container) return;
  const state = window.AppState;
  if (!state.activeFeatureByTab || typeof state.activeFeatureByTab !== 'object') state.activeFeatureByTab = {};
  const currentTab = activeTabId || localStorage.getItem(window.ACTIVE_TAB_KEY) || 'tab-chat';
  const cfg = (state.latestBotConfig && typeof state.latestBotConfig === 'object') ? state.latestBotConfig : {};
  const adminQueueCount = Array.isArray(state.adminQueueCache) ? state.adminQueueCache.filter((q) => q.needs_reply !== false).length : document.querySelectorAll('#adminQueueList > .queue-item').length;
  const transferCount = Array.isArray(state.pendingTransfersCache) ? state.pendingTransfersCache.length : document.querySelectorAll('#heldTransfersList > .queue-item').length;
  const groupCount = Array.isArray(state.groupForwardTargets) ? state.groupForwardTargets.length : 0;
  const hasOffHours = Boolean(String(cfg.off_hours_reply || '').trim());
  const sidebarMap = {
    'tab-chat': [
      { label: '💬 Riwayat Chat', target: 'chatHistoryCard', badge: `${(state.rawLogsCache || []).length}`, badgeClass: 'ok' },
      { label: '🙋 Antrean Admin', target: 'adminQueueCard', badge: `${adminQueueCount}`, badgeClass: adminQueueCount > 0 ? 'ai' : 'ok' },
      { label: '🧾 Bukti Transfer', target: 'heldTransfersCard', badge: `${transferCount}`, badgeClass: transferCount > 0 ? 'ai' : 'ok' }
    ],
    'tab-rules': [
      { label: '⚡ Daftar Aturan', target: 'rulesListCard', badge: `${(state.currentRules || []).length}`, badgeClass: 'ok' },
      { label: '➕ Form Auto-Reply', target: 'ruleFormCard', badge: '', badgeClass: 'ok' },
      { label: '📣 Teruskan ke Grup', target: 'groupForwardCard', badge: `${groupCount}`, badgeClass: 'ok' }
    ],
    'tab-ai': [
      { label: '🤖 Status & Model AI', target: 'aiConfigCard', badge: cfg.ai_enabled ? 'AKTIF' : 'OFF', badgeClass: cfg.ai_enabled ? 'ok' : 'danger' },
      { label: '📚 Knowledge & Prompt', target: 'aiPromptCard', badge: '', badgeClass: 'ok' }
    ],
    'tab-store': [
      { label: '🏪 Profil & Alamat Toko', target: 'storeProfileCard', badge: '', badgeClass: 'ok' },
      { label: '⏰ Luar Jam Kerja', target: 'offHoursCard', badge: hasOffHours ? 'ON' : 'OFF', badgeClass: hasOffHours ? 'ok' : 'danger' },
      { label: '🚫 Nomor Dikecualikan', target: 'excludedNumbersCard', badge: '', badgeClass: 'ok' },
      { label: '✍️ Footer Pesan Bot', target: 'botFooterCard', badge: cfg.bot_footer_enabled ? 'ON' : 'OFF', badgeClass: cfg.bot_footer_enabled ? 'ok' : 'danger' }
    ],
    'tab-broadcast': [
      { label: '📢 Buat Broadcast', target: 'broadcastFormCard', badge: '', badgeClass: 'ok' },
      { label: '📋 Riwayat Kampanye', target: 'broadcastListCard', badge: `${(state.bcCampaignsCache || []).length}`, badgeClass: 'ok' }
    ]
  };
  const items = sidebarMap[currentTab] || sidebarMap['tab-chat'] || [];
  const activeTarget = state.activeFeatureByTab[currentTab] || (items[0] ? items[0].target : '');
  if (activeTarget) state.activeFeatureByTab[currentTab] = activeTarget;
  container.innerHTML = items.map((item) => {
    const isActive = item.target === activeTarget;
    return `<button type="button" data-target="${item.target}" class="sidebar-feature-btn${isActive ? ' active' : ''}" onclick="focusFeatureCard('${item.target}')"><span>${escapeHtml(item.label)}</span>${item.badge !== '' ? `<span class="sync-pill ${item.badgeClass || 'ok'}">${escapeHtml(item.badge)}</span>` : ''}</button>`;
  }).join('');
  const tabSec = document.getElementById(currentTab);
  if (tabSec && activeTarget && document.getElementById(activeTarget)) {
    tabSec.querySelectorAll(':scope > .card').forEach((card) => {
      card.classList.toggle('hidden', card.id !== activeTarget);
    });
  }
}

async function switchAccount(newBotId) {
  const cleanId = String(newBotId || '').trim();
  const state = window.AppState;
  if (!cleanId || cleanId === state.ACTIVE_BOT_ID) return;

  state.ACTIVE_BOT_ID = cleanId;
  try {
    localStorage.setItem(window.ACTIVE_BOT_KEY, state.ACTIVE_BOT_ID);
  } catch (_) {}

  state.SERVER_URL = getAccountServerUrl(state.ACTIVE_BOT_ID);
  state.SERVER_SECRET = getAccountServerSecret(state.ACTIVE_BOT_ID);
  state.secretPromptCancelled = false;
  state.consecutivePollFailures = 0;
  state.isPolling = false;

  state.latestBotConfig = null;
  window.currentBotConfig = null;
  state.rawLogsCache = [];
  state.adminQueueCache = [];
  state.pendingTransfersCache = [];
  state.currentRules = [];
  state.waGroupsCache = [];
  state.groupForwardTargets = [];
  state.bcCampaignsCache = [];

  const badge = document.getElementById('serverConnBadge');
  if (badge) {
    badge.style.color = '#fbbf24';
    badge.textContent = `Memuat akun "${state.ACTIVE_BOT_ID}"...`;
  }

  if (typeof window.pollState === 'function') {
    await window.pollState(true);
  }
}

window.renderAccountSelector = renderAccountSelector;
window.focusFeatureCard = focusFeatureCard;
window.switchTab = switchTab;
window.renderFeatureSidebar = renderFeatureSidebar;
window.switchAccount = switchAccount;