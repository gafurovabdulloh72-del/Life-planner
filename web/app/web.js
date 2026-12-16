'use strict';
/*
 * Brauzer uchun "desktop" qatlami.
 *
 * Dastur UI'si (app.js) ma'lumotni window.desktop orqali o'qiydi/yozadi.
 * Mac'da buni Electron beradi; saytda esa shu fayl beradi — ma'lumot
 * serverda (/api/data) bitta hisob ostida saqlanadi. Shuning uchun sayt,
 * Mac ilovasi va Telegram bitta ma'lumotni ko'rsatadi.
 *
 * app.js'dan OLDIN yuklanadi, shunda init() paytida window.desktop tayyor.
 */
(function () {
  const TOKEN = 'lp-token';
  const USER = 'lp-user';
  const CACHE = 'life-planner-v1';        // oflayn nusxa (app.js ham shu kalitni biladi)
  const POLL_MS = 15000;                   // boshqa qurilma/Telegram o'zgarishini tekshirish

  // --- Hisobsiz kirib bo'lmaydi ---
  if (!localStorage.getItem(TOKEN)) {
    location.replace('/login?next=/app/');
    return;
  }

  const authHeaders = () => {
    const h = { 'content-type': 'application/json' };
    const t = localStorage.getItem(TOKEN);
    if (t) h.authorization = 'Bearer ' + t;
    return h;
  };

  function toLogin() {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(USER);
    location.replace('/login?next=/app/');
  }

  async function apiGet() {
    const r = await fetch('/api/data', { headers: authHeaders() });
    if (r.status === 401) { toLogin(); throw new Error('auth'); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json(); // { data, updatedAt }
  }

  async function apiPut(data) {
    const r = await fetch('/api/data', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ data })
    });
    if (r.status === 401) { toLogin(); throw new Error('auth'); }
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(j.error || ('HTTP ' + r.status));
    }
    return r.json(); // { ok, updatedAt }
  }

  const readCache = () => {
    try { return localStorage.getItem(CACHE); } catch { return null; }
  };
  const writeCache = (data) => {
    try { localStorage.setItem(CACHE, typeof data === 'string' ? data : JSON.stringify(data)); } catch {}
  };

  // Serverdagi oxirgi ko'rgan holatimiz — o'zgarishni shu bo'yicha sezamiz.
  let serverUpdatedAt = null;
  let lastSeenJSON = null;

  // --- Sinxron holati ---
  let sync = { state: 'idle', lastSyncAt: null, error: null };
  const syncSubs = [];
  const extSubs = [];
  function setSync(patch) {
    sync = Object.assign({}, sync, patch);
    for (const cb of syncSubs) { try { cb(sync); } catch {} }
  }

  // Boshqa joyda (Telegram/boshqa qurilma) o'zgarganini tekshirish.
  async function checkRemote(force) {
    try {
      const j = await apiGet();
      const incoming = j && j.data != null ? JSON.stringify(j.data) : null;
      const changed = j.updatedAt !== serverUpdatedAt;
      serverUpdatedAt = j.updatedAt;
      if (incoming == null) return;
      if ((force || changed) && incoming !== lastSeenJSON) {
        lastSeenJSON = incoming;
        writeCache(incoming);
        for (const cb of extSubs) { try { cb(); } catch {} }
      }
    } catch { /* oflayn — keyin qayta urinamiz */ }
  }

  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER) || 'null'); } catch { return null; }
  }

  // --- Telegram bot (serverdagi endpointlar orqali — Mac kerak emas) ---
  async function tgApi(path, opts = {}) {
    const r = await fetch(path, {
      method: opts.method || 'GET',
      headers: authHeaders(),
      body: opts.body != null ? JSON.stringify(opts.body) : undefined
    });
    if (r.status === 401) { toLogin(); throw new Error('auth'); }
    return r.json().catch(() => ({}));
  }

  window.desktop = {
    // --- Ma'lumot ---
    async load() {
      try {
        const j = await apiGet();
        serverUpdatedAt = j.updatedAt;
        if (j && j.data != null) {
          lastSeenJSON = JSON.stringify(j.data);
          writeCache(lastSeenJSON);
          return { data: j.data };
        }
        // Serverda hali bo'sh — lokal nusxa bo'lsa uni ishlatamiz va keyin yuboramiz.
        const cached = readCache();
        if (cached) {
          try { return { data: JSON.parse(cached) }; } catch {}
        }
        return { data: Core.blank() };
      } catch (e) {
        if (e.message === 'auth') return { error: 'Tizimga qayta kiring.' };
        // Tarmoqsiz — oflayn nusxadan ochamiz.
        const cached = readCache();
        if (cached) { try { return { data: JSON.parse(cached) }; } catch {} }
        return { data: Core.blank() };
      }
    },

    async save(data) {
      const json = JSON.stringify(data);
      writeCache(json);                 // avval mahalliy nusxa — hech narsa yo'qolmaydi
      setSync({ state: 'syncing' });
      try {
        const r = await apiPut(data);
        serverUpdatedAt = r.updatedAt;
        lastSeenJSON = json;
        setSync({ state: 'ok', lastSyncAt: Date.now(), error: null });
        return true;
      } catch (e) {
        setSync({ state: 'error', error: e.message });
        throw e;
      }
    },

    // --- Zaxira (brauzerda fayl sifatida) ---
    async export(data) {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Life-Planner-' + Core.day() + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    },
    import() {
      return new Promise((resolve, reject) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = async () => {
          try {
            const f = input.files[0];
            if (!f) { resolve(null); return; }
            if (f.size > 30 * 1024 * 1024) throw new Error('Fayl 30 MB dan katta.');
            resolve(JSON.parse(await f.text()));
          } catch (e) { reject(e); }
        };
        input.addEventListener('cancel', () => resolve(null));
        input.click();
      });
    },
    async restore(data) {
      await this.save(data);
      return true;
    },

    // --- Bildirishnoma ---
    async notify(title, body) {
      try {
        if (!('Notification' in window)) return;
        if (Notification.permission === 'granted') { new Notification(title, { body }); return; }
        if (Notification.permission !== 'denied') {
          const p = await Notification.requestPermission();
          if (p === 'granted') new Notification(title, { body });
        }
      } catch {}
    },
    async fullscreen() { /* saytda kerak emas */ },

    // --- Hisob ---
    auth: {
      async status() {
        try {
          const r = await fetch('/api/me', { headers: authHeaders() });
          if (!r.ok) return { user: getUser() };
          const j = await r.json();
          if (j.user) localStorage.setItem(USER, JSON.stringify(j.user));
          return { user: j.user || getUser() };
        } catch { return { user: getUser() }; }
      },
      logout() { toLogin(); },
      // Saytda kirish alohida sahifada (/login) bajariladi.
      async login() { return { error: 'Saytda /login sahifasidan kiring.' }; },
      async register() { return { error: 'Saytda /login sahifasidan kiring.' }; },
      enter() {}
    },

    // --- Telegram bot (Mac ilovasidagi kabi, lekin to'g'ridan serverga) ---
    telegram: {
      async status() {
        try { return await tgApi('/api/telegram/bot-status'); }
        catch (e) { return { connected: false, error: e.message }; }
      },
      connect(botToken) {
        return tgApi('/api/telegram/connect', { method: 'POST', body: { botToken: String(botToken || '') } });
      },
      disconnect() {
        return tgApi('/api/telegram/disconnect', { method: 'POST' });
      },
      setAi(apiKey, model, provider) {
        return tgApi('/api/telegram/ai', {
          method: 'POST',
          body: { apiKey: String(apiKey || ''), model: String(model || ''), provider: String(provider || '') }
        });
      }
    },

    // --- Ilova ichidagi suzuvchi AI yordamchi (saqlangan AI kaliti bilan) ---
    async assistant(payload) {
      const p = payload && typeof payload === 'object' ? payload : {};
      try {
        return await tgApi('/api/assistant', { method: 'POST', body: {
          message: String(p.message || ''),
          mode: String(p.mode || ''),
          section: String(p.section || 'today'),
          sectionTitle: String(p.sectionTitle || ''),
          context: String(p.context || ''),
          history: Array.isArray(p.history) ? p.history.slice(-6) : [],
          audio: (p.audio && typeof p.audio === 'object' && p.audio.data)
            ? { data: String(p.audio.data).slice(0, 6000000), mime: String(p.audio.mime || 'audio/webm') }
            : undefined
        } });
      } catch (e) {
        return { ok: false, reply: 'Serverga ulanib bo‘lmadi. Internetni tekshiring.' };
      }
    },

    // --- Sinxron ---
    async syncStatus() { return sync; },
    async syncNow() { await checkRemote(true); },
    onSyncStatus(cb) { syncSubs.push(cb); },
    onExternalChange(cb) { extSubs.push(cb); },
  };

  // Boshqa qurilma yoki Telegram o'zgarishini davriy tekshiramiz +
  // sahifa yana faollashganda darhol tekshiramiz.
  setInterval(() => checkRemote(false), POLL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkRemote(false);
  });
})();
