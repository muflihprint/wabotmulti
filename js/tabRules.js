// ============================================================================
// TAB 2: ATURAN AUTO-REPLY & PENERUSAN GRUP WHATSAPP
// ============================================================================
function renderRulesList() {
  const state = window.AppState;
  const container = document.getElementById('rulesListContainer');
  if (!container) return;

  const query = (document.getElementById('rulesSearchInput')?.value || '').trim().toLowerCase();
  const rules = Array.isArray(state.currentRules) ? state.currentRules : [];

  const filtered = rules.filter((r) => {
    if (!query) return true;
    const hay = `${r.keywords || ''} ${r.reply || ''} ${r.followup_keywords || ''}`.toLowerCase();
    return hay.includes(query);
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div style="font-size: 0.85rem; color: #64748b;">Belum ada aturan auto-reply yang cocok.</div>`;
    return;
  }

  container.innerHTML = filtered
    .map((rule) => {
      const isActive = Number(rule.is_active) !== 0 && rule.is_active !== false;
      const pauseBot = Number(rule.pause_bot) === 1 || rule.pause_bot === true;
      const sortOrder = rule.sort_order ?? 10;
      const matchType = rule.match_type === 'exact' ? 'Exact' : 'Contains';
      const targetRole =
        rule.target_role === 'admin'
          ? 'Khusus Admin'
          : rule.target_role === 'customer'
            ? 'Khusus Pelanggan'
            : 'Semua';
      const resolvedReply = applyStoreVariables(rule.reply || '');

      return `
        <div class="rule-item">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap;">
            <div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
                <span class="sync-pill ${isActive ? 'ok' : 'danger'}">${isActive ? 'AKTIF' : 'NONAKTIF'}</span>
                <span class="sync-pill">#${escapeHtml(sortOrder)}</span>
                <span class="sync-pill">${escapeHtml(matchType)}</span>
                <span class="sync-pill">${escapeHtml(targetRole)}</span>
                ${pauseBot ? `<span class="sync-pill ai">🙋 Teruskan ke Admin</span>` : ''}
              </div>
              <div style="font-weight: 700; margin-top: 6px; color: #0f172a;">
                Kata Kunci: <span style="color: #0284c7;">${escapeHtml(rule.keywords || '-')}</span>
              </div>
            </div>

            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button type="button" class="secondary sm" onclick="editRule('${escapeHtml(rule.id)}')">✏️ Edit</button>
              <button type="button" class="secondary sm" onclick="toggleRuleActive('${escapeHtml(rule.id)}', ${!isActive})">
                ${isActive ? '⏸️ Nonaktifkan' : '▶️ Aktifkan'}
              </button>
              <button type="button" class="danger sm" onclick="deleteRule('${escapeHtml(rule.id)}')">🗑️</button>
            </div>
          </div>

          <div style="margin-top: 8px; font-size: 0.85rem; color: #334155; background: #f8fafc; padding: 9px 11px; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(resolvedReply)}</div>

          ${
            rule.followup_keywords
              ? `<div style="margin-top: 6px; font-size: 0.78rem; color: #475569;">
                  ↪️ <strong>Follow-up (${escapeHtml(rule.followup_keywords)}):</strong> ${escapeHtml(applyStoreVariables(rule.followup_reply || ''))}
                </div>`
              : ''
          }
          ${
            rule.media_url
              ? `<div style="margin-top: 6px; font-size: 0.78rem;">
                  📎 <a href="${escapeHtml(resolveMediaFullUrl(rule.media_url))}" target="_blank" rel="noopener noreferrer" style="color: #0284c7;">${escapeHtml(rule.media_url)}</a>
                </div>`
              : ''
          }
        </div>
      `;
    })
    .join('');
}

function editRule(ruleId) {
  const rule = (window.AppState.currentRules || []).find((r) => String(r.id) === String(ruleId));
  if (!rule) return;

  document.getElementById('ruleEditId').value = rule.id;
  document.getElementById('ruleFormTitle').textContent = `✏️ Edit Aturan Auto-Reply (#${rule.id})`;
  document.getElementById('ruleKeywordInput').value = rule.keywords || '';
  document.getElementById('ruleMatchTypeSelect').value = rule.match_type || 'contains';
  document.getElementById('ruleTargetRoleSelect').value = rule.target_role || 'all';
  document.getElementById('rulePriorityInput').value = rule.sort_order ?? 10;
  document.getElementById('replyInput').value = rule.reply || '';
  document.getElementById('followupKeywordsInput').value = rule.followup_keywords || '';
  document.getElementById('followupReplyInput').value = rule.followup_reply || '';
  document.getElementById('ruleMediaUrlInput').value = rule.media_url || '';
  document.getElementById('ruleActiveCheckbox').checked =
    Number(rule.is_active) !== 0 && rule.is_active !== false;
  document.getElementById('ruleHandoverAdminCheckbox').checked =
    Number(rule.pause_bot) === 1 || rule.pause_bot === true;

  refreshAllStoreLivePreviews();
  focusFeatureCard('ruleFormCard');
}

function resetRuleForm() {
  document.getElementById('ruleEditId').value = '';
  document.getElementById('ruleFormTitle').textContent = '➕ Tambah / Edit Aturan Auto-Reply';
  document.getElementById('ruleKeywordInput').value = '';
  document.getElementById('ruleMatchTypeSelect').value = 'contains';
  document.getElementById('ruleTargetRoleSelect').value = 'all';
  document.getElementById('rulePriorityInput').value = '10';
  document.getElementById('replyInput').value = '';
  document.getElementById('followupKeywordsInput').value = '';
  document.getElementById('followupReplyInput').value = '';
  document.getElementById('ruleMediaUrlInput').value = '';
  const fileEl = document.getElementById('ruleMediaFileInput');
  if (fileEl) fileEl.value = '';
  document.getElementById('ruleActiveCheckbox').checked = true;
  document.getElementById('ruleHandoverAdminCheckbox').checked = false;
  refreshAllStoreLivePreviews();
}

async function saveRule() {
  const editId = document.getElementById('ruleEditId').value.trim();
  const keywords = document.getElementById('ruleKeywordInput').value.trim();
  const reply = document.getElementById('replyInput').value.trim();

  if (!keywords || !reply) {
    alert('Kata kunci pemicu dan balasan utama wajib diisi.');
    return;
  }

  const payload = {
    bot_id: window.AppState.ACTIVE_BOT_ID,
    keywords,
    match_type: document.getElementById('ruleMatchTypeSelect').value,
    target_role: document.getElementById('ruleTargetRoleSelect').value,
    sort_order: Number(document.getElementById('rulePriorityInput').value || 10),
    reply,
    followup_keywords: document.getElementById('followupKeywordsInput').value.trim(),
    followup_reply: document.getElementById('followupReplyInput').value.trim(),
    media_url: document.getElementById('ruleMediaUrlInput').value.trim(),
    is_active: document.getElementById('ruleActiveCheckbox').checked ? 1 : 0,
    pause_bot: document.getElementById('ruleHandoverAdminCheckbox').checked ? 1 : 0
  };

  if (editId) {
    payload.id = editId;
  }

  try {
    if (editId) {
      try {
        await apiFetch(`/api/rules/${encodeURIComponent(editId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } catch (_) {
        await apiFetch('/api/rules', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
    } else {
      await apiFetch('/api/rules', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }

    resetRuleForm();
    if (typeof window.pollState === 'function') {
      await window.pollState(false);
    }
  } catch (err) {
    alert(`Gagal menyimpan aturan auto-reply: ${err.message}`);
  }
}

async function toggleRuleActive(ruleId, nextState) {
  const rule = (window.AppState.currentRules || []).find((r) => String(r.id) === String(ruleId));
  if (!rule) return;

  const payload = {
    ...rule,
    bot_id: window.AppState.ACTIVE_BOT_ID,
    is_active: nextState ? 1 : 0
  };

  try {
    try {
      await apiFetch(`/api/rules/${encodeURIComponent(ruleId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } catch (_) {
      await apiFetch('/api/rules', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }
    if (typeof window.pollState === 'function') {
      await window.pollState(false);
    }
  } catch (err) {
    alert(`Gagal mengubah status aturan: ${err.message}`);
  }
}

async function deleteRule(ruleId) {
  if (!window.confirm('Hapus aturan auto-reply ini secara permanen?')) return;
  try {
    await apiFetch(`/api/rules/${encodeURIComponent(ruleId)}`, {
      method: 'DELETE'
    });
    if (typeof window.pollState === 'function') {
      await window.pollState(false);
    }
  } catch (err) {
    alert(`Gagal menghapus aturan: ${err.message}`);
  }
}

function exportRulesJson() {
  const rules = window.AppState.currentRules || [];
  const blob = new Blob([JSON.stringify(rules, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rules_${window.AppState.ACTIVE_BOT_ID}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importRulesJson(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.rules) ? parsed.rules : [];
    if (list.length === 0) {
      alert('File JSON tidak berisi daftar aturan yang valid.');
      return;
    }

    for (const item of list) {
      if (!item.keywords || !item.reply) continue;
      await apiFetch('/api/rules', {
        method: 'POST',
        body: JSON.stringify({
          bot_id: window.AppState.ACTIVE_BOT_ID,
          keywords: item.keywords,
          match_type: item.match_type || 'contains',
          target_role: item.target_role || 'all',
          sort_order: Number(item.sort_order ?? 10),
          reply: item.reply,
          followup_keywords: item.followup_keywords || '',
          followup_reply: item.followup_reply || '',
          media_url: item.media_url || '',
          is_active: Number(item.is_active) !== 0 ? 1 : 0,
          pause_bot: Number(item.pause_bot) === 1 ? 1 : 0
        })
      });
    }

    alert(`Berhasil mengimpor ${list.length} aturan auto-reply.`);
    if (typeof window.pollState === 'function') {
      await window.pollState(false);
    }
  } catch (err) {
    alert(`Gagal mengimpor file JSON aturan: ${err.message}`);
  } finally {
    event.target.value = '';
  }
}

