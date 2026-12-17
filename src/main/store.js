'use strict';

const fs = require('fs');
const path = require('path');
const { todayKey } = require('./util');

const DEFAULT_STATE = {
  version: 1,
  settings: {
    sound: true,
    notify: true,
    autostart: false,
    petOpacity: 0.92,
    petScale: 1,
    petVisible: true,
    widgetVisible: true,
    workMin: 25,
    breakMin: 5,
    theme: 'light'
  },
  tasks: [
    {
      id: 'welcome-task',
      title: '认识一下你的陪办小宠',
      note: '试试在「我的小宠」里抚摸、喂食、玩耍，完成第一个任务拿积分吧！',
      dueDate: null,
      priority: 'medium',
      tags: ['新手'],
      repeat: 'none',
      completed: false,
      createdAt: Date.now(),
      completedAt: null,
      remindAt: null,
      reminderFired: false,
      repeatCount: 0
    }
  ],
  history: [],
  focus: {
    phase: 'idle',
    workMin: 25,
    breakMin: 5,
    sessionsToday: 0,
    rewardedToday: 0,
    totalSessions: 0,
    totalMinutes: 0,
    todayMinutes: 0,
    date: todayKey()
  },
  pet: {
    name: '团团',
    species: 'cat',
    stats: { hunger: 70, mood: 80, cleanliness: 75, energy: 85 },
    growth: 0,
    level: 1,
    coins: 30,
    affinity: 0,
    owned: ['bow'],
    equipped: {},
    cooldowns: {},
    lastDecay: Date.now(),
    lastHintAt: 0
  },
  points: { total: 0, today: 0, date: todayKey() }
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

class Store {
  constructor(userDataDir) {
    this.file = path.join(userDataDir, 'peiban-pet.json');
    this.state = this._load();
    this.save();
  }

  _load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return clone(DEFAULT_STATE);
      return this._merge(clone(DEFAULT_STATE), parsed);
    } catch (e) {
      return clone(DEFAULT_STATE);
    }
  }

  _merge(base, incoming) {
    for (const key of Object.keys(base)) {
      const b = base[key];
      const i = incoming[key];
      if (i === undefined || i === null) continue;
      if (Array.isArray(b)) {
        base[key] = Array.isArray(i) ? i : b;
      } else if (typeof b === 'object') {
        base[key] = this._merge(b, i);
      } else {
        base[key] = i;
      }
    }
    for (const key of Object.keys(incoming)) {
      if (!(key in base)) base[key] = incoming[key];
    }
    return base;
  }

  get() {
    return this.state;
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (e) {
      // 磁盘写入失败时保持内存状态，不阻断应用运行
    }
  }

  replace(next) {
    this.state = next;
    this.save();
  }

  reset() {
    this.replace(clone(DEFAULT_STATE));
  }
}

module.exports = Store;
module.exports.DEFAULT_STATE = DEFAULT_STATE;
