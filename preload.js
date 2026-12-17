'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
const send = (channel, ...args) => ipcRenderer.send(channel, ...args);

contextBridge.exposeInMainWorld('api', {
  getState: () => invoke('state:get'),

  on: (event, callback) => {
    const listener = (_e, ...args) => callback(...args);
    ipcRenderer.on(event, listener);
    return () => ipcRenderer.removeListener(event, listener);
  },

  task: {
    add: (data) => invoke('task:add', data),
    update: (id, patch) => invoke('task:update', id, patch),
    remove: (id) => invoke('task:delete', id),
    complete: (id) => invoke('task:complete', id)
  },

  focus: {
    start: (workMin, breakMin) => invoke('focus:start', workMin, breakMin),
    pause: () => invoke('focus:pause'),
    resume: () => invoke('focus:resume'),
    stop: () => invoke('focus:stop'),
    reset: () => invoke('focus:reset')
  },

  pet: {
    interact: (action) => invoke('pet:interact', action),
    rename: (name) => invoke('pet:rename', name)
  },

  shop: {
    buy: (id) => invoke('shop:buy', id),
    equip: (id) => invoke('shop:equip', id),
    unequip: (slot) => invoke('shop:unequip', slot)
  },

  settings: {
    set: (key, value) => invoke('settings:set', key, value)
  },

  win: {
    showMain: () => invoke('win:showMain'),
    togglePet: () => invoke('win:togglePet'),
    toggleWidget: () => invoke('win:toggleWidget'),
    hideMine: () => send('win:hideMine'),
    setPetOpacity: (v) => send('pet:opacity', v),
    setPetScale: (v) => send('pet:scale', v)
  },

  app: {
    quit: () => invoke('app:quit'),
    version: () => invoke('app:version'),
    autostart: (v) => invoke('app:autostart', v),
    resetData: () => invoke('data:reset')
  }
});
