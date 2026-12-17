'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Store = require('../src/main/store');
const Engine = require('../src/main/engine');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'peiban-pet-test-'));
  const store = new Store(dir);
  const engine = new Engine(store);
  await engine.init();

  // 任务 CRUD
  const initial = store.get().tasks.length;
  const task = engine.addTask({
    title: '测试任务', note: 'hello', dueDate: new Date(Date.now() + 3600000).toISOString(),
    priority: 'high', tags: ['测试', '工作'], repeat: 'none', remindAt: new Date(Date.now() + 60000).toISOString()
  });
  assert.strictEqual(store.get().tasks.length, initial + 1);
  assert.strictEqual(task.priority, 'high');
  assert.ok(engine.reminderTimers.has(task.id));

  engine.updateTask(task.id, { title: '测试任务（已编辑）', priority: 'low' });
  assert.strictEqual(store.get().tasks.find((t) => t.id === task.id).title, '测试任务（已编辑）');

  const pointsBefore = store.get().points.today;
  engine.completeTask(task.id);
  assert.strictEqual(store.get().tasks.find((t) => t.id === task.id).completed, true);
  assert.strictEqual(store.get().points.today, pointsBefore + 10);
  assert.strictEqual(engine.reminderTimers.has(task.id), false);

  // 重复任务
  const repeatTask = engine.addTask({ title: '每天喝水', repeat: 'daily', dueDate: new Date().toISOString() });
  const oldDue = new Date(repeatTask.dueDate).getTime();
  engine.completeTask(repeatTask.id);
  const repeated = store.get().tasks.find((t) => t.id === repeatTask.id);
  assert.strictEqual(repeated.completed, false);
  assert.strictEqual(repeated.repeatCount, 1);
  assert.ok(new Date(repeated.dueDate).getTime() > oldDue);

  // 宠物互动与冷却
  const hungerBefore = store.get().pet.stats.hunger;
  const coinsBefore = store.get().pet.coins;
  const feed = engine.interact('feed');
  assert.strictEqual(feed.ok, true);
  assert.ok(store.get().pet.stats.hunger > hungerBefore);
  assert.strictEqual(store.get().pet.coins, coinsBefore - 5);
  assert.strictEqual(engine.interact('feed').ok, false);

  // 商店
  const buy = engine.buyItem('straw');
  assert.strictEqual(buy.ok, true);
  assert.strictEqual(engine.equipItem('straw').ok, true);
  assert.strictEqual(store.get().pet.equipped.hat, 'straw');

  // 专注正常完成
  engine.startFocus(1, 1);
  engine.focusState.startedAt -= 61000;
  engine._tickFocus();
  assert.ok(store.get().focus.totalSessions >= 1);
  assert.ok(store.get().points.today >= 40);
  assert.strictEqual(engine.getState().focus.runtime.phase, 'break');

  // 防刷分：重置后的轮次不奖励
  engine.stopFocus();
  const beforeCheat = store.get().points.today;
  engine.startFocus(1, 1);
  engine.resetFocus();
  engine.focusState.startedAt -= 61000;
  engine._tickFocus();
  assert.strictEqual(store.get().points.today, beforeCheat);
  engine.stopFocus();

  // 属性衰减
  const petBefore = { ...store.get().pet.stats };
  store.get().pet.lastDecay = Date.now() - 2 * 3600000;
  engine._applyDecay(true);
  assert.ok(store.get().pet.stats.hunger < petBefore.hunger);
  assert.ok(store.get().pet.stats.mood < petBefore.mood);

  // 持久化
  store.save();
  const reloaded = new Store(dir);
  assert.strictEqual(reloaded.get().tasks.find((t) => t.id === task.id).completed, true);
  assert.strictEqual(reloaded.get().pet.equipped.hat, 'straw');

  engine.stopTimers();
  console.log('ALL TESTS PASSED');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
