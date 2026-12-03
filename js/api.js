// ============================================================================
// HELPER UMUM & KONFIGURASI KONEKSI SERVER / API_SECRET
// ============================================================================
function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAccountSupabaseConfig(botId = window.AppState.ACTIVE_BOT_ID) {
  try {
    const raw = localStorage.getItem(`${window.SUPABASE_CACHE_PREFIX}${botId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.url && parsed.anonKey) {
        return { url: parsed.url, anonKey: parsed.anonKey, isCustom: true };
      }
    }
  } catch (_) {}
  return { url: '', anonKey: '', isCustom: false };
}

function getAccountServerUrl(botId = window.AppState.ACTIVE_BOT_ID) {
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return window.location.origin;
  }
  const perBotUrl =
    localStorage.getItem(`${window.STORAGE_URL_KEY}_${botId}`) ||
    localStorage.getItem(`wa_local_server_url_${botId}`);
  if (perBotUrl) return perBotUrl;

  const sb = getAccountSupabaseConfig(botId);
  if (sb.isCustom) return '';
  return (
    localStorage.getItem(window.STORAGE_URL_KEY) ||
    localStorage.getItem('wa_local_server_url') ||
    ''
  );
}

function setAccountServerUrl(botId, url) {
  const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
  if (!cleanUrl) return;
  try {
    localStorage.setItem(`${window.STORAGE_URL_KEY}_${botId}`, cleanUrl);
    if (botId === 'bot_utama') localStorage.setItem(window.STORAGE_URL_KEY, cleanUrl);
  } catch (_) {}
  if (botId === window.AppState.ACTIVE_BOT_ID) {
    window.AppState.SERVER_URL = cleanUrl;
  }
}

function getAccountServerSecret(botId = window.AppState.ACTIVE_BOT_ID) {
  const perBotSecret = sessionStorage.getItem(`${window.STORAGE_SECRET_KEY}_${botId}`);
  if (perBotSecret) return perBotSecret;

  const sb = getAccountSupabaseConfig(botId);
  return sb.isCustom ? '' : (sessionStorage.getItem(window.STORAGE_SECRET_KEY) || '');
}

// Inisialisasi awal URL & Secret pada AppState
window.AppState.SERVER_URL = getAccountServerUrl(window.AppState.ACTIVE_BOT_ID);
window.AppState.SERVER_SECRET = getAccountServerSecret(window.AppState.ACTIVE_BOT_ID);

function updateApiSecretButtonState(isInvalid = false) {
  const btn = document.getElementById('btnChangeApiSecret');
  if (!btn) return;
  if (isInvalid) {
    btn.classList.remove('secondary');
    btn.classList.add('warn');
    btn.textContent = '⚠️ Input Ulang API Secret';
  } else {
    btn.classList.remove('warn');
    btn.classList.add('secondary');
    btn.textContent = '🔑 Ubah API Secret';
  }
}

function clearInvalidServerSecret(badSecret = '', statusCode = 401) {
  const activeBotId = window.AppState.ACTIVE_BOT_ID;
  try {
    sessionStorage.removeItem(`${window.STORAGE_SECRET_KEY}_${activeBotId}`);
    const sb = getAccountSupabaseConfig(activeBotId);
    const globalSecret = sessionStorage.getItem(window.STORAGE_SECRET_KEY) || '';
    if (!sb.isCustom || (badSecret && globalSecret === badSecret)) {
      sessionStorage.removeItem(window.STORAGE_SECRET_KEY);
    }
  } catch (_) {}

  window.AppState.SERVER_SECRET = '';
  window.AppState.secretPromptCancelled = true;
  updateApiSecretButtonState(true);

  const badge = document.getElementById('serverConnBadge');
  if (badge) {
    badge.style.color = '#f87171';
    badge.textContent = `API_SECRET tidak valid (HTTP ${statusCode}) — klik "⚠️ Input Ulang API Secret"`;
  }
}

function ensureServerSecret(forcePrompt = false) {
  const state = window.AppState;
  if (forcePrompt) {
    state.secretPromptCancelled = false;
  } else {
    state.SERVER_SECRET = getAccountServerSecret(state.ACTIVE_BOT_ID);
    if (state.SERVER_SECRET) return state.SERVER_SECRET;
    if (state.secretPromptCancelled) {
      throw new Error('API_SECRET belum dimasukkan. Klik tombol "Ubah API Secret" di bar atas.');
    }
  }

  const promptLabel = forcePrompt
    ? `Masukkan API_SECRET baru untuk akun "${state.ACTIVE_BOT_ID}" (sesuai API_SECRET di .env server laptop):`
    : `Masukkan API_SECRET untuk akun "${state.ACTIVE_BOT_ID}" (dari file .env server laptop):`;

  const value = window.prompt(promptLabel);
  if (!value || !value.trim()) {
    if (!forcePrompt) {
      state.secretPromptCancelled = true;
    }
    throw new Error('API_SECRET belum dimasukkan.');
  }

  state.SERVER_SECRET = value.trim();
  state.secretPromptCancelled = false;
  sessionStorage.setItem(`${window.STORAGE_SECRET_KEY}_${state.ACTIVE_BOT_ID}`, state.SERVER_SECRET);

  const sb = getAccountSupabaseConfig(state.ACTIVE_BOT_ID);
  if (!sb.isCustom) {
    sessionStorage.setItem(window.STORAGE_SECRET_KEY, state.SERVER_SECRET);
  }
  updateApiSecretButtonState(false);
  return state.SERVER_SECRET;
}

async function changeServerApiSecret() {
  try {
    ensureServerSecret(true);
    window.AppState.consecutivePollFailures = 0;
    const badge = document.getElementById('serverConnBadge');
    if (badge) {
      badge.style.color = '#fbbf24';
      badge.textContent = 'Memverifikasi API_SECRET...';
    }
    if (typeof window.pollState === 'function') {
      await window.pollState(true);
    }
  } catch (err) {
    if (err && err.message && !err.message.includes('belum dimasukkan')) {
      alert(err.message);
    }
  }
}

function appendBotQuery(endpoint) {
  if (!endpoint) return endpoint;
  if (endpoint.includes('bot_id=')) return endpoint;
  const sep = endpoint.includes('?') ? '&' : '?';
  return `${endpoint}${sep}bot_id=${encodeURIComponent(window.AppState.ACTIVE_BOT_ID)}`;
}

async function apiFetch(endpoint, options = {}) {
  const state = window.AppState;
  if (!state.SERVER_URL) {
    const manualUrl = window.prompt(
      'Masukkan URL Server Laptop (contoh: http://localhost:3000 atau URL Cloudflare Tunnel):'
    );
    if (manualUrl && manualUrl.trim()) {
      setAccountServerUrl(state.ACTIVE_BOT_ID, manualUrl.trim());
    } else {
      throw new Error('URL Server Laptop belum diisi.');
    }
  }

  const apiSecret = ensureServerSecret();
  const { timeoutMs = 10000, headers: extraHeaders = {}, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = {
      'Content-Type': 'application/json',
      'x-api-secret': apiSecret,
      'x-api-key': apiSecret,
      'Authorization': `Bearer ${apiSecret}`,
      ...extraHeaders
    };
    const finalEndpoint = appendBotQuery(endpoint);
    const res = await fetch(`${state.SERVER_URL}${finalEndpoint}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));

    if (res.status === 401 || res.status === 403) {
      clearInvalidServerSecret(apiSecret, res.status);
      throw new Error(
        data.error || `API_SECRET tidak valid (HTTP ${res.status}). Silakan klik "⚠️ Input Ulang API Secret".`
      );
    }

    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    updateApiSecretButtonState(false);
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Koneksi timeout (server lambat merespons).');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function resolveMediaFullUrl(rawUrl) {
  const cleanUrl = String(rawUrl || '').trim();
  if (!cleanUrl) return '';

  if (
    /^https?:\/\//i.test(cleanUrl) ||
    cleanUrl.startsWith('data:') ||
    cleanUrl.startsWith('blob:')
  ) {
    return cleanUrl;
  }

  const configuredBase = String(
    window.AppState.SERVER_URL ||
    getAccountServerUrl(window.AppState.ACTIVE_BOT_ID) ||
    localStorage.getItem(window.STORAGE_URL_KEY) ||
    window.location.origin
  ).trim().replace(/\/+$/, '');

  const normalizedPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
  return `${configuredBase}${normalizedPath}`;
}

async function syncServerUrlFromSupabase() {
  const state = window.AppState;
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    state.SERVER_URL = window.location.origin;
    setAccountServerUrl(state.ACTIVE_BOT_ID, state.SERVER_URL);
    return state.SERVER_URL;
  }

  const cachedUrl = getAccountServerUrl(state.ACTIVE_BOT_ID);
  if (cachedUrl) {
    state.SERVER_URL = cachedUrl;
  }

  const sb = getAccountSupabaseConfig(state.ACTIVE_BOT_ID);
  if (!sb || !sb.url || !sb.anonKey) {
    return state.SERVER_URL;
  }

  const baseUrl = sb.url.replace(/\/+$/, '');
  const authHeaders = {
    apikey: sb.anonKey,
    Authorization: `Bearer ${sb.anonKey}`
  };

  try {
    const res = await fetch(
      `${baseUrl}/rest/v1/wa_bot_config?id=eq.${encodeURIComponent(state.ACTIVE_BOT_ID)}&select=server_url`,
      { headers: authHeaders }
    );
    if (res.ok) {
      const rows = await res.json();
      const remoteUrl = String(rows?.[0]?.server_url || '').trim();
      if (remoteUrl) {
        setAccountServerUrl(state.ACTIVE_BOT_ID, remoteUrl);
        return state.SERVER_URL;
      }
    }
  } catch (_) {}

  try {
    const endpointId = state.latestBotConfig?.supabase_endpoint_id || 'utama';
    const resEp = await fetch(
      `${baseUrl}/rest/v1/wa_server_endpoint?id=eq.${encodeURIComponent(endpointId)}&select=server_url,url`,
      { headers: authHeaders }
    );
    if (resEp.ok) {
      const rowsEp = await resEp.json();
      const epUrl = String(rowsEp?.[0]?.server_url || rowsEp?.[0]?.url || '').trim();
      if (epUrl) {
        setAccountServerUrl(state.ACTIVE_BOT_ID, epUrl);
      }
    }
  } catch (_) {}

  return state.SERVER_URL;
}

window.escapeHtml = escapeHtml;
window.getAccountSupabaseConfig = getAccountSupabaseConfig;
window.getAccountServerUrl = getAccountServerUrl;
window.setAccountServerUrl = setAccountServerUrl;
window.getAccountServerSecret = getAccountServerSecret;
window.updateApiSecretButtonState = updateApiSecretButtonState;
window.clearInvalidServerSecret = clearInvalidServerSecret;
window.ensureServerSecret = ensureServerSecret;
window.changeServerApiSecret = changeServerApiSecret;
window.appendBotQuery = appendBotQuery;
window.apiFetch = apiFetch;
window.resolveMediaFullUrl = resolveMediaFullUrl;
window.syncServerUrlFromSupabase = syncServerUrlFromSupabase;