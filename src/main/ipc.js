'use strict';

const { ipcMain, dialog } = require('electron');

module.exports = function registerIpc({ app, engine, windows, quit }) {
  ipcMain.handle('state:get', () => engine.getState());

  const handlers = {
    'task:add': (data) => engine.addTask(data),
    'task:update': (id, patch) => engine.updateTask(id, patch),
    'task:delete': (id) => engine.deleteTask(id),
    'task:complete': (id) => engine.completeTask(id),

    'focus:start': (workMin, breakMin) => engine.startFocus(workMin, breakMin),
    'focus:pause': () => engine.pauseFocus(),
    'focus:resume': () => engine.resumeFocus(),
    'focus:stop': () => engine.stopFocus(),
    'focus:reset': () => engine.resetFocus(),

    'pet:interact': (action) => engine.interact(action),
    'pet:rename': (name) => engine.renamePet(name),

    'shop:buy': (id) => engine.buyItem(id),
    'shop:equip': (id) => engine.equipItem(id),
    'shop:unequip': (slot) => engine.unequipItem(slot),

    'settings:set': (key, value) => engine.setSetting(key, value),

    'win:showMain': () => windows.showMain(),
    'win:togglePet': () => windows.togglePet(),
    'win:toggleWidget': () => windows.toggleWidget(),

    'app:quit': () => quit(),
    'app:version': () => app.getVersion(),
    'app:autostart': (value) => {
      const on = !!value;
      app.setLoginItemSettings({ openAtLogin: on });
      engine.setSetting('autostart', on);
      return on;
    },
    'data:reset': async () => {
      const result = await dialog.showMessageBox({
        type: 'warning',
        buttons: ['取消', '确认清空'],
        defaultId: 0,
        title: '重置数据',
        message: '确定要清空所有任务、积分和宠物数据吗？此操作不可撤销。'
      });
      if (result.response === 1) {
        engine.resetAll();
        return true;
      }
      return false;
    }
  };

  for (const [channel, fn] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, ...args) => fn(...args));
  }

  ipcMain.on('pet:opacity', (_e, v) => windows.setPetOpacity(v));
  ipcMain.on('pet:scale', (_e, v) => windows.setPetScale(v));
  ipcMain.on('win:hideMine', (e) => windows.hideMine(e.sender.id));
};
