'use strict';

const { BrowserWindow, screen } = require('electron');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const RENDERER = path.join(__dirname, '..', 'renderer');

class WindowManager {
  constructor({ engine, app, isQuitting }) {
    this.engine = engine;
    this.app = app;
    this.isQuitting = isQuitting;
    this.windows = {};
  }

  _webPreferences() {
    return {
      preload: path.join(ROOT, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    };
  }

  createAll() {
    this.windows.main = this._createMain();
    this.windows.pet = this._createPet();
    this.windows.widget = this._createWidget();
  }

  _closeGuard(win) {
    win.on('close', (e) => {
      if (!this.isQuitting()) {
        e.preventDefault();
        win.hide();
      }
    });
  }

  _createMain() {
    const win = new BrowserWindow({
      width: 1040,
      height: 720,
      minWidth: 800,
      minHeight: 580,
      title: '陪办小宠 · 桌面任务屋',
      icon: path.join(ROOT, 'build', 'icon.png'),
      backgroundColor: '#fdf6f0',
      webPreferences: this._webPreferences()
    });
    win.loadFile(path.join(RENDERER, 'index.html'));
    this._closeGuard(win);
    return win;
  }

  _createPet() {
    const s = this.engine.getState().settings;
    const win = new BrowserWindow({
      width: Math.round(190 * (s.petScale || 1)),
      height: Math.round(215 * (s.petScale || 1)),
      minWidth: 90,
      minHeight: 100,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: true,
      hasShadow: false,
      opacity: s.petOpacity != null ? s.petOpacity : 0.92,
      webPreferences: this._webPreferences()
    });
    win.loadFile(path.join(RENDERER, 'pet.html'));
    win.setAlwaysOnTop(true, 'floating');
    win.setIgnoreMouseEvents(false);
    const area = screen.getPrimaryDisplay().workAreaSize;
    win.setPosition(Math.max(0, area.width - 220), Math.max(0, area.height - 245));
    if (s.petVisible === false) win.hide();
    this._closeGuard(win);
    return win;
  }

  _createWidget() {
    const s = this.engine.getState().settings;
    const win = new BrowserWindow({
      width: 330,
      height: 208,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      opacity: 0.95,
      webPreferences: this._webPreferences()
    });
    win.loadFile(path.join(RENDERER, 'widget.html'));
    win.setAlwaysOnTop(true, 'floating');
    const area = screen.getPrimaryDisplay().workAreaSize;
    win.setPosition(Math.max(0, area.width - 350), 24);
    if (s.widgetVisible === false) win.hide();
    this._closeGuard(win);
    return win;
  }

  showMain() {
    const w = this.windows.main;
    if (!w || w.isDestroyed()) return;
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
  }

  toggleMain() {
    const w = this.windows.main;
    if (!w || w.isDestroyed()) return;
    if (w.isVisible() && w.isFocused()) w.hide();
    else this.showMain();
  }

  togglePet() {
    const w = this.windows.pet;
    if (!w || w.isDestroyed()) return;
    if (w.isVisible()) w.hide();
    else w.show();
    this.engine.setSetting('petVisible', w.isVisible());
  }

  toggleWidget() {
    const w = this.windows.widget;
    if (!w || w.isDestroyed()) return;
    if (w.isVisible()) w.hide();
    else w.show();
    this.engine.setSetting('widgetVisible', w.isVisible());
  }

  hideMine(webContentsId) {
    for (const [name, w] of Object.entries(this.windows)) {
      if (w && !w.isDestroyed() && w.webContents.id === webContentsId) {
        w.hide();
        return name;
      }
    }
    return null;
  }

  setPetOpacity(v) {
    const w = this.windows.pet;
    if (w && !w.isDestroyed()) w.setOpacity(Math.min(1, Math.max(0.15, Number(v) || 0.92)));
  }

  setPetScale(v) {
    const w = this.windows.pet;
    if (!w || w.isDestroyed()) return;
    const scale = Math.min(2, Math.max(0.5, Number(v) || 1));
    w.setSize(Math.round(190 * scale), Math.round(215 * scale));
  }

  broadcast(channel, payload) {
    for (const w of Object.values(this.windows)) {
      if (w && !w.isDestroyed()) {
        try {
          w.webContents.send(channel, payload);
        } catch (e) {
          // 窗口正在关闭时忽略
        }
      }
    }
  }

  destroyAll() {
    for (const w of Object.values(this.windows)) {
      if (w && !w.isDestroyed()) w.destroy();
    }
    this.windows = {};
  }
}

module.exports = WindowManager;
