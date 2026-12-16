const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.invoke('db:load'),
  save: (d) => ipcRenderer.invoke('db:save', d),
  export: (d) => ipcRenderer.invoke('backup:export', d),
  import: () => ipcRenderer.invoke('backup:import'),
  restore: (d) => ipcRenderer.invoke('backup:restore', d),
  backups: () => ipcRenderer.invoke('backup:folder'),
  notify: (t, b) => ipcRenderer.invoke('notify', t, b),
  fullscreen: () => ipcRenderer.invoke('window:fullscreen'),
  // Telegram ko'prigi holati va oxirgi xabarlar
  bridgeStatus: () => ipcRenderer.invoke('bridge:status'),
  bridgeActivity: () => ipcRenderer.invoke('bridge:activity'),
  // Akkaunt — serverga kirish/ro'yxatdan o'tish (tarmoq asosiy jarayonda).
  auth: {
    status: () => ipcRenderer.invoke('auth:status'),
    login: (creds) => ipcRenderer.invoke('auth:login', creds),
    register: (creds) => ipcRenderer.invoke('auth:register', creds),
    logout: () => ipcRenderer.invoke('auth:logout'),
    enter: () => ipcRenderer.invoke('auth:enter')
  },
  // Telegram bot — foydalanuvchining shaxsiy boti (tarmoq asosiy jarayonda).
  telegram: {
    status: () => ipcRenderer.invoke('telegram:status'),
    connect: (botToken) => ipcRenderer.invoke('telegram:connect', botToken),
    disconnect: () => ipcRenderer.invoke('telegram:disconnect'),
    setAi: (apiKey, model, provider) => ipcRenderer.invoke('telegram:set-ai', apiKey, model, provider)
  },
  // Ilova ichidagi suzuvchi AI yordamchi (tarmoq asosiy jarayonda; kalit serverda).
  assistant: (payload) => ipcRenderer.invoke('assistant:chat', payload),
  // Server bilan sinxronizatsiya holati
  syncStatus: () => ipcRenderer.invoke('sync:status'),
  syncNow: () => ipcRenderer.invoke('sync:now'),
  onSyncStatus: (cb) => {
    ipcRenderer.on('sync:status', (_e, s) => cb(s));
  },
  // Fayl tashqaridan (Telegram ko'prigi tomonidan) yoki serverdan o'zgarganda chaqiriladi.
  onExternalChange: (cb) => {
    ipcRenderer.on('data:external-change', () => cb());
  },
  // Eski "Life Desk" papkasidan ma'lumot ko'chirilgan bo'lsa xabar beradi
  onMigrated: (cb) => {
    ipcRenderer.on('data:migrated', (_e, from) => cb(from));
  },
  // Yangilanish
  updateState: () => ipcRenderer.invoke('update:state'),
  updatePhase: () => ipcRenderer.invoke('update:phase'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  cancelAutoInstall: () => ipcRenderer.invoke('update:cancel-auto'),
  openUpdate: () => ipcRenderer.invoke('update:open'),
  onUpdateAvailable: (cb) => {
    ipcRenderer.on('update:available', (_e, info) => cb(info));
  },
  onUpdatePhase: (cb) => {
    ipcRenderer.on('update:phase', (_e, p) => cb(p));
  }
});
