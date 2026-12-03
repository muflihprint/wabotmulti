// ============================================================================
// TAB 3: KONFIGURASI ASISTEN AI, API KEY, & SYSTEM PROMPT
// ============================================================================
function setSelectSafe(id, rawVal, fallbackVal, aliasMap = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  const raw = String(rawVal ?? '').trim();
  const mapped = Object.prototype.hasOwnProperty.call(aliasMap, raw) ? aliasMap[raw] : raw;
  const hasOption = Array.from(el.options || []).some((opt) => opt.value === mapped);
  el.value = hasOption ? mapped : fallbackVal;
}

function ensureBotRoleOption(roleVal) {
  const el = document.getElementById('botRoleNameInput');
  if (!el) return;
  const clean = String(roleVal || 'Customer Service').trim() || 'Customer Service';
  if (el.tagName === 'SELECT') {
    let exists = Array.from(el.options).some((o) => o.value === clean);
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = clean;
      opt.textContent = clean;
      const customOpt = Array.from(el.options).find((o) => o.value === '__custom__');
      if (customOpt) el.insertBefore(opt, customOpt); else el.appendChild(opt);
    }
    el.value = clean;
    el.dataset.prevValue = clean;
  } else {
    el.value = clean;
  }
}

function handleBotRoleSelectChange(el) {
  if (!el) return;
  if (el.value === '__custom__') {
    const custom = window.prompt('Masukkan nama peran bot kustom:', el.dataset.prevValue || 'Customer Service');
    if (custom && custom.trim()) {
      ensureBotRoleOption(custom.trim());
    } else {
      el.value = el.dataset.prevValue || 'Customer Service';
    }
  } else {
    el.dataset.prevValue = el.value; const adminBox = document.getElementById('aiAdminPromptInput'); if (/admin|sekretaris/i.test(el.value) && adminBox && !adminBox.value.trim()) insertAdminTaskMenuTemplate(true);
  }
}

function populateAiForm(cfg, force = false) {
  if (!cfg || typeof cfg !== 'object') return;
  const activeEl = document.activeElement;
  const tabEl = document.getElementById('tab-ai');
  if (!force && tabEl && activeEl && tabEl.contains(activeEl)) return;
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
  const enabledEl = document.getElementById('aiEnabledCheckbox');
  if (enabledEl) enabledEl.checked = Number(cfg.ai_enabled) === 1 || cfg.ai_enabled === true;
  setSelectSafe('aiModeSelect', cfg.ai_mode, 'auto', { always: 'auto', smart: 'auto', all: 'auto', on: 'auto', fallback: 'manual', rules_first: 'manual', off: 'manual', disabled: 'manual' });
  setVal('aiModelInput', cfg.ai_model || 'gemini-2.5-flash');
  setVal('geminiApiKeyInput', cfg.gemini_api_key || '');
  setVal('groqApiKeyInput', cfg.groq_api_key || '');
  setVal('openrouterApiKeyInput', cfg.openrouter_api_key || '');
  const rawPolicy = cfg.admin_assist_policy || (cfg.admin_mode_assist ? 'rules_only' : 'off');
  setSelectSafe('adminAssistPolicySelect', rawPolicy, 'off', { all: 'off', none: 'off', disabled: 'off', normal: 'off', rules: 'rules_only', manual: 'rules_only', both: 'ai_and_rules', all_assist: 'ai_and_rules' });
  const roleVal = String(cfg.bot_role_name || 'Customer Service').trim() || 'Customer Service';
  ensureBotRoleOption(roleVal);
  setVal('adminNumbersInput', cfg.admin_numbers || '');
  const groupReplyEl = document.getElementById('allowGroupReplyCheckbox');
  if (groupReplyEl) groupReplyEl.checked = Number(cfg.allow_group_reply) === 1 || cfg.allow_group_reply === true;
  setVal('groupTriggerPrefixInput', cfg.group_trigger_prefix || '!bot');
  setVal('aiSystemPromptInput', cfg.ai_system_prompt ?? cfg.system_prompt ?? '');
  setVal('aiBusinessKnowledgeInput', cfg.ai_business_knowledge ?? cfg.business_knowledge ?? '');
  setVal('aiRuntimePromptInput', cfg.ai_runtime_prompt ?? cfg.runtime_prompt ?? '');
  setVal('aiAdminPromptInput', cfg.ai_admin_prompt ?? cfg.admin_prompt ?? '');
  renderAiConnectedStoreBanner('aiConnectedStoreBanner', cfg);
}

async function saveAiSettings() {
  const sysPrompt = document.getElementById('aiSystemPromptInput').value;
  const bizKnowledge = document.getElementById('aiBusinessKnowledgeInput').value;
  const runtimePrompt = document.getElementById('aiRuntimePromptInput').value;
  const adminPrompt = document.getElementById('aiAdminPromptInput').value;
  const policyVal = document.getElementById('adminAssistPolicySelect').value || 'off';
  const rawRole = document.getElementById('botRoleNameInput').value.trim(); const roleVal = (!rawRole || rawRole === '__custom__') ? 'Customer Service' : rawRole;
  const payload = {
    bot_id: window.AppState.ACTIVE_BOT_ID,
    ai_enabled: document.getElementById('aiEnabledCheckbox').checked ? 1 : 0,
    ai_mode: document.getElementById('aiModeSelect').value || 'auto',
    ai_model: document.getElementById('aiModelInput').value.trim() || 'gemini-2.5-flash',
    gemini_api_key: document.getElementById('geminiApiKeyInput').value.trim(),
    groq_api_key: document.getElementById('groqApiKeyInput').value.trim(),
    openrouter_api_key: document.getElementById('openrouterApiKeyInput').value.trim(),
    admin_assist_policy: policyVal, admin_mode_assist: policyVal !== 'off' ? 1 : 0,
    bot_role_name: roleVal,
    admin_numbers: document.getElementById('adminNumbersInput').value.trim(),
    allow_group_reply: document.getElementById('allowGroupReplyCheckbox').checked ? 1 : 0,
    group_trigger_prefix: document.getElementById('groupTriggerPrefixInput').value.trim(),
    ai_system_prompt: sysPrompt,
    system_prompt: sysPrompt,
    ai_business_knowledge: bizKnowledge,
    business_knowledge: bizKnowledge,
    ai_runtime_prompt: runtimePrompt,
    runtime_prompt: runtimePrompt,
    ai_admin_prompt: adminPrompt,
    admin_prompt: adminPrompt
  };
  try {
    await apiFetch('/api/config', { method: 'POST', body: JSON.stringify(payload) });
    alert('Pengaturan AI & Prompt berhasil disimpan ke SQLite server.');
    if (typeof window.pollState === 'function') await window.pollState(true);
  } catch (err) {
    alert(`Gagal menyimpan pengaturan AI: ${err.message}`);
  }
}

async function testAiSandbox() {
  const sampleMsg = window.prompt(
    'Masukkan contoh pertanyaan pelanggan untuk menguji respon AI:',
    'Halo kak, daftar harga cetak spanduk dan jam bukanya sampai jam berapa?'
  );
  if (!sampleMsg || !sampleMsg.trim()) return;

  try {
    const res = await apiFetch('/api/accounts/' + encodeURIComponent(window.AppState.ACTIVE_BOT_ID) + '/test-ai', {
      method: 'POST',
      timeoutMs: 25000,
      body: JSON.stringify({
        bot_id: window.AppState.ACTIVE_BOT_ID,
        message: sampleMsg.trim(),
        ai_model: document.getElementById('aiModelInput').value.trim(),
        ai_system_prompt: applyStoreVariables(document.getElementById('aiSystemPromptInput').value),
        ai_business_knowledge: applyStoreVariables(document.getElementById('aiBusinessKnowledgeInput').value)
      })
    });
    const replyText = res.reply || res.response || res.text || JSON.stringify(res);
    alert(`🤖 Hasil Balasan AI:\n\n${replyText}`);
  } catch (err) {
    alert(`Uji coba AI gagal: ${err.message}`);
  }
}

function exportAiConfigJson() {
  const exportData = {
    ai_enabled: document.getElementById('aiEnabledCheckbox').checked ? 1 : 0,
    ai_mode: document.getElementById('aiModeSelect').value,
    ai_model: document.getElementById('aiModelInput').value.trim(),
    admin_assist_policy: document.getElementById('adminAssistPolicySelect').value,
    bot_role_name: document.getElementById('botRoleNameInput').value.trim(),
    allow_group_reply: document.getElementById('allowGroupReplyCheckbox').checked ? 1 : 0,
    group_trigger_prefix: document.getElementById('groupTriggerPrefixInput').value.trim(),
    ai_system_prompt: document.getElementById('aiSystemPromptInput').value,
    ai_business_knowledge: document.getElementById('aiBusinessKnowledgeInput').value,
    ai_runtime_prompt: document.getElementById('aiRuntimePromptInput').value,
    ai_admin_prompt: document.getElementById('aiAdminPromptInput').value
  };

  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ai_config_${window.AppState.ACTIVE_BOT_ID}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importAiConfigJson(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const cfg = JSON.parse(text);
    populateAiForm(cfg, true);
    alert('Konfigurasi AI berhasil dimuat ke form. Klik "Simpan Pengaturan AI" untuk menyimpan.');
  } catch (err) {
    alert(`Gagal membaca file JSON AI: ${err.message}`);
  } finally {
    event.target.value = '';
  }
}

window.populateAiForm = populateAiForm;
window.saveAiSettings = saveAiSettings;
window.testAiSandbox = testAiSandbox;
window.exportAiConfigJson = exportAiConfigJson;
window.importAiConfigJson = importAiConfigJson;
window.handleBotRoleSelectChange = handleBotRoleSelectChange;

function insertAdminTaskMenuTemplate(silent = false) {
  const el = document.getElementById('aiAdminPromptInput');
  if (!el) return;
  const tpl = `Saat pengguna adalah ADMIN, bertindaklah sebagai Asisten Admin & Operasional Toko. Jika admin menyapa atau mengetik 'menu', 'tugas', atau 'bantuan', tampilkan daftar opsi tugas yang dapat dikerjakan dalam format poin angka (1-8) berikut:\n1. Cek Laporan Keuangan & Omzet\n2. Cek & Ubah Harga / Promo Produk\n3. Kirim Foto Produk\n4. Hitung Total Pesanan\n5. Cek Stok Inventaris\n6. Cek Piutang & Utang\n7. Sinkronisasi Database Supabase\n8. Kontrol Bot & Jeda Pelanggan\n\nInformasikan bahwa Admin cukup membalas dengan angka (1-8) atau mengetik perintah langsung.`;
  if (el.value.trim() && !silent) {
    if (!window.confirm('Ganti isi Instruksi Khusus Mode Admin dengan template daftar poin tugas?')) return;
  }
  el.value = tpl;
  el.focus();
}
window.insertAdminTaskMenuTemplate = insertAdminTaskMenuTemplate;
