// ============================================================================
// POLLING STATE UTAMA & INISIALISASI DASHBOARD
// ============================================================================
function updateQrAndConnectionUi(cfg, statePayload) {
  const safeCfg = (cfg && typeof cfg === 'object') ? cfg : {};
  const status = String(safeCfg.status || statePayload?.status || 'disconnected');
  const qrData = safeCfg.qr || safeCfg.qrCode || statePayload?.qr || '';

  const qrSection = document.getElementById('qrSection');
  const qrImg = document.getElementById('qrImage');
  const statusText = document.getElementById('statusText');
  const toggleEl = document.getElementById('toggleActive');
  const contactPill = document.getElementById('contactCountPill');

  if (toggleEl && !window.AppState.isTogglingBotEnabled) {
    const rawEnabled = safeCfg.enabled !== undefined ? safeCfg.enabled : (safeCfg.bot_enabled ?? 1);
    toggleEl.checked = Number(rawEnabled) === 1 || rawEnabled === true;
  }

  if (contactPill) {
    const count = Number(
      statePayload?.contactsCount ??
      statePayload?.contacts_count ??
      window.AppState.contactsCount ??
      0
    );
    window.AppState.contactsCount = count;
    contactPill.textContent = `${count} Kontak`;
  }

  if (!qrSection || !qrImg || !statusText) return;

  if (status === 'connected') {
    qrSection.classList.add('hidden');
    qrImg.style.display = 'none';
    qrImg.src = '';
  } else {
    qrSection.classList.remove('hidden');
    if (qrData) {
      qrImg.src = qrData.startsWith('data:')
        ? qrData
        : `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(qrData)}`;
      qrImg.style.display = 'block';
      statusText.textContent =
        'Buka WhatsApp di HP Anda > Perangkat Tertaut > Tautkan Perangkat, lalu scan QR Code di atas.';
    } else {
      qrImg.style.display = 'none';
      statusText.textContent =
        status === 'connecting'
          ? 'Sedang menghubungkan ke WhatsApp, mohon tunggu beberapa detik...'
          : 'Sesi WhatsApp belum terhubung. Klik "Refresh / Minta QR Baru" untuk memunculkan QR Code.';
    }
  }
}

function applyStateToUi(data, forceFormSync = false) {
  const state = window.AppState;
  const safeData = (data && typeof data === 'object') ? data : {};
  const cfg = safeData.config || safeData.botConfig || {};

  state.latestBotConfig = cfg;
  window.currentBotConfig = cfg;

  state.rawLogsCache = Array.isArray(safeData.recentLogs)
    ? safeData.recentLogs
    : Array.isArray(safeData.logs)
      ? safeData.logs
      : [];

  state.adminQueueCache = Array.isArray(safeData.adminQueue) ? safeData.adminQueue : [];
  state.pendingTransfersCache = Array.isArray(safeData.pendingTransfers)
    ? safeData.pendingTransfers
    : [];
  state.currentRules = Array.isArray(safeData.rules) ? safeData.rules : [];
  state.bcCampaignsCache = Array.isArray(safeData.broadcasts) ? safeData.broadcasts : [];

  if (Array.isArray(safeData.groups) && safeData.groups.length > 0) {
    state.waGroupsCache = safeData.groups;
  }

  try {
    const rawTargets = cfg.group_forward_targets;
    if (Array.isArray(rawTargets)) {
      state.groupForwardTargets = rawTargets;
    } else if (typeof rawTargets === 'string' && rawTargets.trim()) {
      state.groupForwardTargets = JSON.parse(rawTargets);
    } else {
      state.groupForwardTargets = [];
    }
  } catch (_) {
    state.groupForwardTargets = [];
  }

  renderAccountSelector(safeData.accounts, cfg);
  updateQrAndConnectionUi(cfg, safeData);

  // Render semua panel tab
  renderAdminQueue();
  renderHeldTransfers();
  renderGroupedWhatsAppView();
  renderRulesList();
  populateWaGroupsSelect();
  renderGroupForwardTargets();
  if (typeof window.populatePollOptionsForm === 'function') {
    populatePollOptionsForm(cfg, forceFormSync);
  }
  populateAiForm(cfg, forceFormSync);
  populateStoreForm(cfg, forceFormSync);
  renderBroadcastList();
  renderFeatureSidebar();
}

async function pollState(forceFormSync = false) {
  const state = window.AppState;
  if (state.isPolling) return;
  if (state.secretPromptCancelled && !forceFormSync) return;

  state.isPolling = true;
  const badge = document.getElementById('serverConnBadge');

  try {
    const data = await apiFetch('/api/state');
    state.consecutivePollFailures = 0;

    if (badge) {
      badge.style.color = '#4ade80';
      badge.textContent = `Terhubung (${state.SERVER_URL})`;
    }

    applyStateToUi(data, forceFormSync);
  } catch (err) {
    state.consecutivePollFailures += 1;
    if (badge) {
      badge.style.color = '#f87171';
      badge.textContent = err.message || 'Gagal terhubung ke server';
    }
  } finally {
    state.isPolling = false;
  }
}

window.updateQrAndConnectionUi = updateQrAndConnectionUi;
window.applyStateToUi = applyStateToUi;
window.pollState = pollState;

document.addEventListener('DOMContentLoaded', async () => {
  // Pasang toolbar variabel data toko pada seluruh textarea template
  mountStoreVarToolbar('replyInput', 'ruleReplyLivePreview');
  mountStoreVarToolbar('followupReplyInput', 'followupReplyLivePreview');
  mountStoreVarToolbar('offHoursReplyInput', 'offHoursReplyLivePreview');
  mountStoreVarToolbar('botFooterTextInput', 'botFooterLivePreview');

  // Pulihkan tab aktif terakhir
  const savedTab = localStorage.getItem(window.ACTIVE_TAB_KEY) || 'tab-chat';
  switchTab(savedTab);

  // Sinkronkan URL server lalu muat state pertama kali
  await syncServerUrlFromSupabase();
  await pollState(true);

  // Polling berkala setiap 5 detik untuk pembaruan chat, antrean, QR, dan broadcast
  setInterval(() => {
    if (document.hidden) return;
    if (window.AppState.consecutivePollFailures >= 5) return;
    pollState(false);
  }, 5000);
});
;(function(){if(window.__liveConfigSyncStarted)return;window.__liveConfigSyncStarted=true;let lastSig='';setInterval(async()=>{if(document.hidden||typeof apiFetch!=='function')return;try{const d=await apiFetch('/api/state');const cfg=d&&(d.botConfig||d.config);if(!cfg)return;const sig=[cfg.id,cfg.updated_at,cfg.admin_numbers,cfg.excluded_numbers,cfg.enabled,cfg.ai_enabled].join('|');if(!lastSig){lastSig=sig;return;}if(sig===lastSig)return;lastSig=sig;if(window.AppState){window.AppState.botConfig=cfg;window.AppState.config=cfg;}const sv=(id,v)=>{const el=document.getElementById(id);if(el&&document.activeElement!==el&&el.value!==v){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}};sv('adminNumbersInput',cfg.admin_numbers||'');sv('excludedNumbersInput',cfg.excluded_numbers||'');['botEnabledToggle','botActiveToggle','enabledToggle'].forEach(id=>{const cb=document.getElementById(id);if(cb&&cb.type==='checkbox'&&document.activeElement!==cb)cb.checked=Boolean(cfg.enabled);});['aiEnabledToggle','aiActiveToggle'].forEach(id=>{const cb=document.getElementById(id);if(cb&&cb.type==='checkbox'&&document.activeElement!==cb)cb.checked=Boolean(cfg.ai_enabled);});}catch(_){}},3000);})();