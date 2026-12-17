'use strict';

const Store = require('./store');
const SHOP = require('./shop-items');
const {
  todayKey, uid, clamp, clampNum, nextOccurrence, formatShort
} = require('./util');

const DAILY_REWARD_CAP = 12;
const FOCUS_EPS = 0.98;

const PET_ACTIONS = {
  pet: {
    label: '抚摸', cost: 0, cooldown: 5,
    fx: { mood: 6, affinity: 1 },
    lines: ['咕噜咕噜～好舒服', '被摸摸头啦，开心！', '再摸一下嘛～', '尾巴摇起来了！']
  },
  feed: {
    label: '喂食', cost: 5, cooldown: 30,
    fx: { hunger: 22, cleanliness: -4, energy: 6 },
    lines: ['好好吃！谢谢你', '吃饱饱啦～', '这个我喜欢！', '再来一口嘛']
  },
  water: {
    label: '喂水', cost: 3, cooldown: 30,
    fx: { mood: 4, energy: 5, cleanliness: -1 },
    lines: ['咕咚咕咚～', '喝饱啦，精神好', '凉凉的真舒服']
  },
  play: {
    label: '玩耍', cost: 0, cooldown: 60,
    fx: { mood: 16, energy: -12, hunger: -6 },
    lines: ['再来一次！', '玩得好开心！', '捉到毛球啦～', '这个最好玩！']
  },
  bath: {
    label: '洗澡', cost: 8, cooldown: 120,
    fx: { cleanliness: 32, mood: -4 },
    lines: ['湿哒哒…不过干净啦', '香喷喷～', '洗澡澡，变干净']
  },
  walk: {
    label: '散步', cost: 0, cooldown: 180,
    fx: { mood: 18, energy: -8, hunger: -8, cleanliness: -5 },
    lines: ['外面好玩！', '散步回来啦', '晒到太阳啦～', '看到小鸟了！']
  }
};

class Engine {
  constructor(store) {
    this.store = store;
    this.listeners = new Map();
    this.reminderTimers = new Map();
    this.decayTimer = null;
    this.focusTimer = null;
    this.focusState = null;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event).delete(fn);
  }

  emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch (e) {
        // 单个监听出错不影响其他监听
      }
    }
  }

  getState() {
    const s = JSON.parse(JSON.stringify(this.store.get()));
    s.focus.runtime = this._focusRuntime();
    s.shop = SHOP;
    s.petActions = PET_ACTIONS;
    s.today = todayKey();
    return s;
  }

  _commit() {
    this.store.save();
    this.emit('state', this.getState());
  }

  async init() {
    this._rollDaily();
    this._applyDecay(true);
    this._scheduleAllReminders();
    this._commit();
  }

  startTimers() {
    this.decayTimer = setInterval(() => {
      this._rollDaily();
      this._applyDecay(false);
    }, 60 * 1000);
    this.focusTimer = setInterval(() => this._tickFocus(), 1000);
  }

  stopTimers() {
    if (this.decayTimer) clearInterval(this.decayTimer);
    if (this.focusTimer) clearInterval(this.focusTimer);
    for (const t of this.reminderTimers.values()) clearTimeout(t);
    this.reminderTimers.clear();
  }

  handleResume() {
    this._rollDaily();
    this._applyDecay(false);
    this._scheduleAllReminders();
    this._commit();
  }

  // ---------------- 通用 ----------------

  _rollDaily() {
    const s = this.store.get();
    const key = todayKey();
    if (s.points.date !== key) {
      s.points.date = key;
      s.points.today = 0;
    }
    if (s.focus.date !== key) {
      s.focus.date = key;
      s.focus.sessionsToday = 0;
      s.focus.rewardedToday = 0;
      s.focus.todayMinutes = 0;
    }
  }

  _applyDecay(silent) {
    const s = this.store.get();
    const now = Date.now();
    const hours = Math.max(0, (now - (s.pet.lastDecay || now)) / 3600000);
    if (hours < 0.01) return;

    const p = s.pet.stats;
    p.hunger = clamp(p.hunger - hours * 3);
    p.mood = clamp(p.mood - hours * 2);
    p.cleanliness = clamp(p.cleanliness - hours * 1.5);
    p.energy = clamp(p.energy - hours * 2);
    s.pet.lastDecay = now;

    if (!silent) {
      const low = [];
      if (p.hunger < 30) low.push('饿了');
      if (p.mood < 30) low.push('有点无聊');
      if (p.cleanliness < 30) low.push('该洗澡了');
      if (p.energy < 30) low.push('有点累');
      if (low.length && now - (s.pet.lastHintAt || 0) > 5 * 60 * 1000) {
        s.pet.lastHintAt = now;
        const text = `${s.pet.name}${low.join('、')}，快来照顾我吧～`;
        this.emit('pet-hint', { text, stats: { ...p } });
      }
    }
    this.store.save();
    this.emit('state', this.getState());
  }

  _addPoints(n) {
    const s = this.store.get();
    s.points.total += n;
    s.points.today += n;
  }

  _addGrowth(n) {
    const p = this.store.get().pet;
    p.growth = Math.max(0, p.growth + n);
    const lvl = Math.max(1, Math.floor(Math.sqrt(p.growth / 60)) + 1);
    if (lvl !== p.level) {
      p.level = lvl;
      this.emit('level-up', { name: p.name, level: lvl });
    }
    p.level = lvl;
  }

  // ---------------- 任务 ----------------

  addTask(data) {
    const s = this.store.get();
    const d = data || {};
    const task = {
      id: uid(),
      title: String(d.title || '').trim() || '未命名任务',
      note: String(d.note || ''),
      dueDate: d.dueDate || null,
      priority: ['low', 'medium', 'high'].includes(d.priority) ? d.priority : 'medium',
      tags: Array.isArray(d.tags) ? d.tags.filter(Boolean).slice(0, 6).map(String) : [],
      repeat: ['none', 'daily', 'weekdays', 'weekly', 'monthly'].includes(d.repeat) ? d.repeat : 'none',
      completed: false,
      createdAt: Date.now(),
      completedAt: null,
      remindAt: d.remindAt || null,
      reminderFired: false,
      repeatCount: 0
    };
    s.tasks.push(task);
    this._scheduleReminder(task);
    this._commit();
    return task;
  }

  updateTask(id, patch) {
    const s = this.store.get();
    const t = s.tasks.find((x) => x.id === id);
    if (!t) return null;
    const p = patch || {};
    const allowed = ['title', 'note', 'dueDate', 'priority', 'tags', 'repeat', 'remindAt'];
    for (const key of allowed) {
      if (key in p) t[key] = p[key];
    }
    if ('title' in p) t.title = String(t.title || '').trim() || '未命名任务';
    t.reminderFired = false;
    this._clearReminder(id);
    this._scheduleReminder(t);
    this._commit();
    return t;
  }

  deleteTask(id) {
    const s = this.store.get();
    const idx = s.tasks.findIndex((x) => x.id === id);
    if (idx === -1) return false;
    s.tasks.splice(idx, 1);
    this._clearReminder(id);
    this._commit();
    return true;
  }

  completeTask(id) {
    const s = this.store.get();
    const t = s.tasks.find((x) => x.id === id);
    if (!t || t.completed) return false;

    const now = Date.now();
    s.history.unshift({
      id: uid(),
      taskId: t.id,
      title: t.title,
      completedAt: now,
      repeat: t.repeat
    });
    if (s.history.length > 500) s.history.length = 500;

    this._addPoints(10);
    this._addGrowth(2);
    this._clearReminder(id);

    if (t.repeat !== 'none') {
      const next = nextOccurrence(t.dueDate, t.repeat);
      t.dueDate = next;
      t.remindAt = t.remindAt ? nextOccurrence(t.remindAt, t.repeat) : null;
      t.reminderFired = false;
      t.completed = false;
      t.completedAt = null;
      t.repeatCount = (t.repeatCount || 0) + 1;
      this._scheduleReminder(t);
      this.emit('toast', { type: 'task', text: `「${t.title}」完成，下次 ${formatShort(next)} 再来～` });
    } else {
      t.completed = true;
      t.completedAt = now;
      this.emit('toast', { type: 'task', text: `完成「${t.title}」！+10 积分` });
    }
    this._commit();
    return true;
  }

  _scheduleAllReminders() {
    for (const t of this.store.get().tasks) this._scheduleReminder(t);
  }

  _clearReminder(id) {
    const timer = this.reminderTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.reminderTimers.delete(id);
    }
  }

  _scheduleReminder(task) {
    if (!task || task.completed || !task.remindAt || task.reminderFired) return;
    const ms = new Date(task.remindAt).getTime() - Date.now();
    if (ms <= 0 || ms > 2147483647) return;

    const timer = setTimeout(() => {
      const t = this.store.get().tasks.find((x) => x.id === task.id);
      if (t && !t.completed && !t.reminderFired) {
        t.reminderFired = true;
        this.store.save();
        this.emit('reminder', { taskId: t.id, title: t.title, dueDate: t.dueDate });
        this.emit('state', this.getState());
      }
      this.reminderTimers.delete(task.id);
    }, ms);
    this.reminderTimers.set(task.id, timer);
  }

  // ---------------- 专注 ----------------

  _focusRuntime() {
    const f = this.focusState;
    if (!f) {
      return { phase: 'idle', remainingMs: 0, totalMs: 0, paused: false, sessionId: null };
    }
    const now = f.paused ? f.pauseAt : Date.now();
    const elapsed = Math.max(0, now - f.startedAt - f.pausedElapsed);
    const totalMs = f.durationMin * 60000;
    return {
      phase: f.phase,
      remainingMs: Math.max(0, totalMs - elapsed),
      totalMs,
      paused: !!f.paused,
      sessionId: f.id
    };
  }

  _tickFocus() {
    const f = this.focusState;
    if (!f) return;
    const rt = this._focusRuntime();
    this.emit('focus-tick', rt);
    if (f.paused || rt.remainingMs > 0) return;
    if (f.phase === 'work') this._finishWork(f);
    else this._finishBreak(f);
  }

  startFocus(workMin, breakMin) {
    const s = this.store.get();
    if (workMin != null) s.settings.workMin = clampNum(workMin, 1, 180);
    if (breakMin != null) s.settings.breakMin = clampNum(breakMin, 1, 60);
    s.focus.workMin = s.settings.workMin;
    s.focus.breakMin = s.settings.breakMin;

    if (this.focusState) return this.getState();
    this.focusState = {
      id: uid(),
      phase: 'work',
      durationMin: s.focus.workMin,
      startedAt: Date.now(),
      pausedElapsed: 0,
      pauseAt: 0,
      paused: false,
      resets: 0,
      skipped: false
    };
    this._commit();
    return this.getState();
  }

  pauseFocus() {
    const f = this.focusState;
    if (f && !f.paused) {
      f.pauseAt = Date.now();
      f.paused = true;
    }
    this._commit();
    return this.getState();
  }

  resumeFocus() {
    const f = this.focusState;
    if (f && f.paused) {
      f.pausedElapsed += Date.now() - f.pauseAt;
      f.paused = false;
    }
    this._commit();
    return this.getState();
  }

  resetFocus() {
    const f = this.focusState;
    if (!f) return this.getState();
    f.resets += 1;
    const duration = f.durationMin;
    const phase = f.phase;
    this.focusState = {
      id: uid(),
      phase,
      durationMin: duration,
      startedAt: Date.now(),
      pausedElapsed: 0,
      pauseAt: 0,
      paused: false,
      resets: f.resets,
      skipped: false
    };
    this.emit('toast', { type: 'focus', text: '本轮已重置，重置过的轮次不计积分' });
    this._commit();
    return this.getState();
  }

  stopFocus() {
    if (!this.focusState) return this.getState();
    const phase = this.focusState.phase;
    this.focusState = null;
    this.emit('focus-stopped', { phase });
    this.emit('toast', { type: 'focus', text: '已结束专注，本轮不发放奖励' });
    this._commit();
    return this.getState();
  }

  _finishWork(f) {
    const s = this.store.get();
    const actualMin = f.durationMin;
    const realElapsed = Date.now() - f.startedAt - f.pausedElapsed;
    const legit = !f.skipped && f.resets === 0 && realElapsed >= actualMin * 60000 * FOCUS_EPS;

    let points = 0;
    if (legit) {
      const capped = s.focus.rewardedToday >= DAILY_REWARD_CAP;
      points = capped ? Math.round(30 * 0.2) : 30;
      s.focus.rewardedToday += 1;
      s.focus.sessionsToday += 1;
      s.focus.totalSessions += 1;
      s.focus.totalMinutes += actualMin;
      s.focus.todayMinutes += actualMin;
      this._addPoints(points);
      this._addGrowth(8 + Math.floor(actualMin / 5));
      s.pet.stats.mood = clamp(s.pet.stats.mood + 6);
      s.pet.coins += 3;
    }

    this.focusState = null;
    this.emit('focus-complete', { minutes: actualMin, points, legit, capped: s.focus.rewardedToday > DAILY_REWARD_CAP });
    this._commit();
    this.startBreak(s.settings.breakMin);
  }

  startBreak(minutes) {
    const s = this.store.get();
    const duration = clampNum(minutes != null ? minutes : s.settings.breakMin, 1, 60);
    this.focusState = {
      id: uid(),
      phase: 'break',
      durationMin: duration,
      startedAt: Date.now(),
      pausedElapsed: 0,
      pauseAt: 0,
      paused: false,
      resets: 0,
      skipped: false
    };
    this._commit();
  }

  _finishBreak() {
    this.focusState = null;
    this.emit('break-complete', {});
    this._commit();
  }

  // ---------------- 宠物 ----------------

  interact(action) {
    const def = PET_ACTIONS[action];
    if (!def) return { ok: false, text: '未知互动' };

    const s = this.store.get();
    const p = s.pet;
    const now = Date.now();
    const last = p.cooldowns[action] || 0;
    const remain = def.cooldown * 1000 - (now - last);
    if (remain > 0) {
      return { ok: false, text: `${def.label}还在冷却中（${Math.ceil(remain / 1000)} 秒）` };
    }
    if (p.coins < def.cost) {
      return { ok: false, text: `金币不够啦，还差 ${def.cost - p.coins} 枚` };
    }

    p.coins -= def.cost;
    for (const [k, v] of Object.entries(def.fx)) {
      if (k === 'affinity') p.affinity = Math.max(0, p.affinity + v);
      else if (k in p.stats) p.stats[k] = clamp(p.stats[k] + v);
    }
    if (action === 'feed' && p.stats.hunger < 30) p.stats.hunger = clamp(p.stats.hunger + 8);
    p.cooldowns[action] = now;
    this._addGrowth(2);

    const line = def.lines[Math.floor(Math.random() * def.lines.length)];
    this.emit('pet-feedback', { action, text: line });
    this.emit('toast', { type: 'pet', text: line });
    this._commit();
    return { ok: true, text: line };
  }

  renamePet(name) {
    const clean = String(name || '').trim().slice(0, 10);
    if (!clean) return { ok: false, text: '名字不能为空' };
    this.store.get().pet.name = clean;
    this._commit();
    return { ok: true, text: `以后就叫你「${clean}」啦` };
  }

  // ---------------- 商店 ----------------

  buyItem(id) {
    const item = SHOP.find((i) => i.id === id);
    if (!item) return { ok: false, text: '没有这件装扮' };
    const p = this.store.get().pet;
    if (p.owned.includes(id)) return { ok: true, text: '已经拥有啦' };
    if (p.coins < item.price) return { ok: false, text: `金币不足，还差 ${item.price - p.coins} 枚` };
    p.coins -= item.price;
    p.owned.push(id);
    this._commit();
    return { ok: true, text: `买到了「${item.name}」！去穿戴看看吧` };
  }

  equipItem(id) {
    const p = this.store.get().pet;
    const item = SHOP.find((i) => i.id === id);
    if (!item || !p.owned.includes(id)) return { ok: false, text: '还没有这件装扮' };
    p.equipped[item.slot] = id;
    this._commit();
    return { ok: true, text: `已穿戴「${item.name}」` };
  }

  unequipItem(slot) {
    const p = this.store.get().pet;
    if (!(slot in p.equipped)) return { ok: false, text: '这个位置没有穿戴装扮' };
    delete p.equipped[slot];
    this._commit();
    return { ok: true, text: '已脱下' };
  }

  // ---------------- 设置与数据 ----------------

  setSetting(key, value) {
    const s = this.store.get();
    if (!(key in s.settings)) return false;
    s.settings[key] = value;
    if (key === 'workMin') s.focus.workMin = clampNum(value, 1, 180);
    if (key === 'breakMin') s.focus.breakMin = clampNum(value, 1, 60);
    this._commit();
    return true;
  }

  resetAll() {
    this.stopTimers();
    this.store.reset();
    this._rollDaily();
    this._scheduleAllReminders();
    this.startTimers();
    this._commit();
  }
}

module.exports = Engine;
