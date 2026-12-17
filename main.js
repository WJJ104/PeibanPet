'use strict';

const { app, Menu, powerMonitor, Notification } = require('electron');

const Store = require('./src/main/store');
const Engine = require('./src/main/engine');
const WindowManager = require('./src/main/windows');
const TrayManager = require('./src/main/tray');
const registerIpc = require('./src/main/ipc');

let store = null;
let engine = null;
let windows = null;
let tray = null;
let isQuitting = false;

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (windows) windows.showMain();
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);

    store = new Store(app.getPath('userData'));
    engine = new Engine(store);
    windows = new WindowManager({ engine, app, isQuitting: () => isQuitting });
    tray = new TrayManager({ app, engine, windows, iconPath: require('path').join(__dirname, 'build', 'icon.png') });

    registerIpc({
      app,
      engine,
      windows,
      tray,
      quit: () => {
        isQuitting = true;
        app.quit();
      }
    });

    await engine.init();

    engine.on('state', (state) => windows.broadcast('state', state));
    engine.on('focus-tick', (rt) => windows.broadcast('focus-tick', rt));
    engine.on('toast', (data) => windows.broadcast('toast', data));
    engine.on('pet-feedback', (data) => windows.broadcast('pet-feedback', data));
    engine.on('pet-hint', (data) => {
      windows.broadcast('pet-hint', data);
      windows.broadcast('toast', { type: 'pet', text: data.text });
    });
    engine.on('reminder', (data) => {
      const s = engine.getState();
      if (s.settings.notify) {
        showNotification('陪办小宠 · 任务提醒', `该做「${data.title}」啦`);
      }
      windows.broadcast('reminder', data);
      windows.broadcast('toast', { type: 'task', text: `该做「${data.title}」啦` });
    });
    engine.on('focus-complete', (data) => {
      const s = engine.getState();
      if (s.settings.notify) {
        showNotification('专注完成 🎉', `完成 ${data.minutes} 分钟，获得 ${data.points} 积分！`);
      }
      windows.broadcast('celebrate', data);
      windows.broadcast('toast', { type: 'focus', text: `专注完成！+${data.points} 积分` });
    });
    engine.on('break-complete', () => {
      const s = engine.getState();
      if (s.settings.notify) showNotification('休息结束', '休息好啦，准备下一轮专注吧～');
      windows.broadcast('break-complete', {});
      windows.broadcast('toast', { type: 'focus', text: '休息结束，准备下一轮吧～' });
    });
    engine.on('level-up', (data) => {
      windows.broadcast('toast', { type: 'pet', text: `${data.name} 升级到 Lv.${data.level} 啦！` });
    });

    windows.createAll();
    engine.startTimers();

    powerMonitor.on('resume', () => engine.handleResume());

    app.on('activate', () => windows.showMain());
  });
}

function showNotification(title, body) {
  try {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, silent: false });
    n.show();
  } catch (e) {
    // 通知不可用时静默降级为应用内气泡
  }
}

app.on('window-all-closed', (e) => {
  if (!isQuitting) e.preventDefault();
});

app.on('before-quit', () => {
  isQuitting = true;
  if (engine) engine.stopTimers();
  if (store) store.save();
  if (tray) tray.destroy();
});
