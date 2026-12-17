'use strict';

const { Tray, Menu, nativeImage } = require('electron');

class TrayManager {
  constructor({ app, engine, windows, iconPath }) {
    this.app = app;
    this.engine = engine;
    this.windows = windows;
    this.iconPath = iconPath;
    this.tray = null;

    try {
      const img = nativeImage.createFromPath(iconPath);
      this.tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img);
      this.tray.setToolTip('陪办小宠');
      this.tray.on('double-click', () => this.windows.showMain());
      this.engine.on('state', () => this.refresh());
      this.refresh();
    } catch (e) {
      this.tray = null;
    }
  }

  refresh() {
    if (!this.tray || this.tray.isDestroyed()) return;
    const s = this.engine.getState();
    const pending = s.tasks.filter((t) => !t.completed).length;
    const autostart = this.app.getLoginItemSettings().openAtLogin;
    const focusPhase = s.focus.runtime.phase;
    const focusLabel = focusPhase === 'work' || focusPhase === 'break'
      ? '⏹ 停止当前专注'
      : '▶ 开始 25 分钟专注';

    this.tray.setToolTip(`陪办小宠 · 待办 ${pending} · 今日积分 ${s.points.today}`);

    const menu = Menu.buildFromTemplate([
      { label: '🐾 陪办小宠', enabled: false },
      { type: 'separator' },
      { label: '打开 / 收起主界面', click: () => this.windows.toggleMain() },
      { label: s.settings.petVisible ? '隐藏桌宠' : '显示桌宠', click: () => this.windows.togglePet() },
      { label: s.settings.widgetVisible ? '隐藏桌面小组件' : '显示桌面小组件', click: () => this.windows.toggleWidget() },
      { type: 'separator' },
      {
        label: focusLabel,
        click: () => {
          if (focusPhase === 'work' || focusPhase === 'break') this.engine.stopFocus();
          else this.engine.startFocus();
        }
      },
      { type: 'separator' },
      {
        label: '开机自启动',
        type: 'checkbox',
        checked: !!autostart,
        click: (item) => {
          this.app.setLoginItemSettings({ openAtLogin: item.checked });
          this.engine.setSetting('autostart', item.checked);
        }
      },
      {
        label: '系统通知',
        type: 'checkbox',
        checked: !!s.settings.notify,
        click: (item) => this.engine.setSetting('notify', item.checked)
      },
      {
        label: '声音提醒',
        type: 'checkbox',
        checked: !!s.settings.sound,
        click: (item) => this.engine.setSetting('sound', item.checked)
      },
      { type: 'separator' },
      { label: '退出', click: () => this.app.quit() }
    ]);

    this.tray.setContextMenu(menu);
  }

  destroy() {
    if (this.tray && !this.tray.isDestroyed()) this.tray.destroy();
    this.tray = null;
  }
}

module.exports = TrayManager;
