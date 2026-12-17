'use strict';

(function () {
  const $ = (id) => document.getElementById(id);
  const api = window.api;

  let state = null;
  let currentView = 'today';
  let filter = 'all';
  let editingId = null;
  let audioCtx = null;

  const PRIORITY = { high: '高', medium: '中', low: '低' };
  const REPEAT = { none: '', daily: '每天', weekdays: '工作日', weekly: '每周', monthly: '每月' };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toISO(localValue) {
    if (!localValue) return null;
    const d = new Date(localValue);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function isOverdue(task) {
    if (!task.dueDate || task.completed) return false;
    return new Date(task.dueDate).getTime() < Date.now();
  }

  function fmtDue(iso) {
    if (!iso) return '无截止时间';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '无截止时间';
    const now = new Date();
    const same = d.toDateString() === now.toDateString();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const diff = d.getTime() - Date.now();
    let rel = '';
    if (diff < 0) {
      const mins = Math.floor(-diff / 60000);
      rel = mins < 60 ? `（逾期 ${mins} 分钟）` : `（逾期 ${Math.floor(mins / 60)} 小时）`;
    } else if (diff < 3600000) {
      rel = `（${Math.max(1, Math.floor(diff / 60000))} 分钟后）`;
    }
    return `${same ? '今天' : `${d.getMonth() + 1}/${d.getDate()}`} ${hm}${rel}`;
  }

  function fmtTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // ---------- 声音 ----------
  function playTone(type) {
    if (!state || !state.settings.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const notes = type === 'focus' ? [523, 659, 784]
        : type === 'task' ? [880, 880]
        : type === 'break' ? [660]
        : [520];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = audioCtx.currentTime + i * 0.16;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } catch (e) {
      // 音频不可用时静默降级
    }
  }

  function showToast(text, type) {
    const wrap = $('toasts');
    const el = document.createElement('div');
    el.className = `toast ${type || ''}`;
    el.textContent = text;
    wrap.appendChild(el);
    playTone(type === 'focus' ? 'focus' : type === 'task' ? 'task' : 'pet');
    setTimeout(() => el.remove(), 4200);
  }

  function makeConfetti() {
    const layer = $('confetti-layer');
    layer.innerHTML = '';
    const colors = ['#C85F38', '#F2B84B', '#7FA86B', '#E97786', '#8FB8C9'];
    for (let i = 0; i < 28; i++) {
      const piece = document.createElement('i');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 900}ms`;
      piece.style.animationDuration = `${1800 + Math.random() * 1600}ms`;
      piece.style.transform = `rotate(${Math.random() * 180}deg)`;
      layer.appendChild(piece);
    }
  }

  function showCelebrate(data) {
    $('celebrate-text').textContent = data.legit
      ? `完成 ${data.minutes} 分钟专注，获得 ${data.points} 积分！小宠也更开心啦`
      : '本轮未完成有效专注，休息一下再来吧';
    $('celebrate-pet').dataset.mode = 'happy';
    makeConfetti();
    $('celebrate').classList.remove('hidden');
  }

  function playPetMode(action, duration = 2000) {
    const pet = $('pet-big');
    if (!pet) return;
    pet.dataset.mode = action || 'idle';
    clearTimeout(playPetMode.timer);
    playPetMode.timer = setTimeout(() => { pet.dataset.mode = 'idle'; }, duration);
  }

  function showPointsPop(x, y, text = '+10') {
    const pop = document.createElement('span');
    pop.className = 'points-pop';
    pop.textContent = text;
    pop.style.left = `${x}px`;
    pop.style.top = `${y}px`;
    document.body.appendChild(pop);
    setTimeout(() => pop.remove(), 900);
  }

  // ---------- 渲染 ----------
  function render() {
    if (!state) return;
    renderSidebar();
    renderTasks();
    renderFocus();
    renderPet();
    renderShop();
    renderSettings();
  }

  function renderSidebar() {
    $('sb-points').textContent = state.points.total;
    $('sb-today').textContent = state.points.today;
    $('sb-wallet').textContent = `${state.pet.coins} · Lv.${state.pet.level}`;
    const pending = state.tasks.filter((t) => !t.completed).length;
    $('sb-tip').textContent = pending
      ? `还有 ${pending} 项待办，一次做一件就好～`
      : '待办清空啦，去陪小宠玩会儿吧';
    const now = new Date();
    const week = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];
    $('today-date').textContent = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · 星期${week}`;
  }

  function renderTasks() {
    const titles = { today: '今日任务', done: '已完成', all: '全部任务' };
    $('view-title').textContent = titles[currentView] || '任务';

    let list = [];
    if (currentView === 'done') {
      list = state.history.map((h) => ({
        id: h.id,
        title: h.title,
        completed: true,
        completedAt: h.completedAt,
        priority: 'low',
        tags: [],
        repeat: h.repeat,
        note: '',
        dueDate: null
      }));
    } else {
      list = state.tasks.filter((t) => {
        if (currentView === 'today') return !t.completed;
        return true;
      });
    }

    if (filter === 'high') list = list.filter((t) => t.priority === 'high');
    if (filter === 'today') list = list.filter((t) => t.dueDate && new Date(t.dueDate).toDateString() === new Date().toDateString());
    if (filter === 'overdue') list = list.filter((t) => isOverdue(t));

    list.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      if (ad !== bd) return ad - bd;
      const order = { high: 0, medium: 1, low: 2 };
      return (order[a.priority] ?? 1) - (order[b.priority] ?? 1);
    });

    $('task-count').textContent = `${list.length} 项`;
    $('empty-tip').classList.toggle('hidden', list.length > 0);
    const box = $('task-list');
    box.innerHTML = list.map((t) => {
      const tags = (t.tags || []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('');
      const repeat = REPEAT[t.repeat] ? `<span class="tag repeat-badge"><svg class="icon"><use href="#i-repeat"></use></svg>${REPEAT[t.repeat]}</span>` : '';
      const overdue = isOverdue(t) ? '<span class="tag due-overdue">已逾期</span>' : '';
      const ops = currentView === 'done'
        ? `<span class="muted">${fmtTime(t.completedAt)} 完成</span>`
        : `<button class="btn small" data-op="edit" data-id="${t.id}">编辑</button>
           <button class="btn small danger" data-op="delete" data-id="${t.id}">删除</button>`;
      return `<div class="task prio-${t.priority || 'medium'} ${t.completed ? 'done' : ''}">
        ${currentView === 'done' ? '' : `<input type="checkbox" data-op="complete" data-id="${t.id}" ${t.completed ? 'checked' : ''}>`}
        <div class="task-main">
          <div class="task-title">${escapeHtml(t.title)}</div>
          ${t.note ? `<div class="task-note">${escapeHtml(t.note)}</div>` : ''}
          <div class="task-meta">
            <span class="tag prio-${t.priority}">${PRIORITY[t.priority] || '中'}优先</span>
            ${repeat}${overdue}
            <span class="tag"><svg class="icon"><use href="#i-clock"></use></svg>${fmtDue(t.dueDate)}</span>
            ${t.remindAt ? `<span class="tag"><svg class="icon"><use href="#i-bell"></use></svg>${fmtDue(t.remindAt)} 提醒</span>` : ''}
            ${tags}
            ${t.repeatCount ? `<span class="tag">已完成 ${t.repeatCount} 次</span>` : ''}
          </div>
        </div>
        <div class="task-ops">${ops}</div>
      </div>`;
    }).join('');
  }

  function renderFocus() {
    $('work-min').value = state.settings.workMin;
    $('break-min').value = state.settings.breakMin;
    $('today-focus').textContent = `${state.focus.todayMinutes} 分钟`;
    $('focus-sessions').textContent = `${state.focus.sessionsToday} 轮`;
    $('focus-total').textContent = `${state.focus.totalMinutes} 分钟`;
    $('focus-total-sessions').textContent = `${state.focus.totalSessions} 轮`;
    const rt = state.focus.runtime || { phase: 'idle' };
    updateRing(rt);
  }

  function updateRing(rt) {
    const total = rt.totalMs || (state ? state.settings.workMin * 60000 : 1500000);
    const remain = rt.remainingMs || total;
    const sec = Math.ceil(remain / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    $('focus-time').textContent = `${mm}:${ss}`;
    const phaseText = {
      idle: '准备开始',
      work: rt.paused ? '专注已暂停' : '专注中',
      break: rt.paused ? '休息已暂停' : '休息中'
    };
    $('focus-phase').textContent = phaseText[rt.phase] || '准备开始';
    const ratio = total ? Math.max(0, Math.min(1, remain / total)) : 1;
    const deg = Math.round((1 - ratio) * 360);
    $('focus-ring').style.background = `conic-gradient(var(--accent) ${deg}deg, var(--accent-soft) ${deg}deg)`;
    const running = rt.phase === 'work' || rt.phase === 'break';
    $('focus-start').disabled = running;
    $('focus-pause').disabled = !running || rt.paused;
    $('focus-resume').disabled = !running || !rt.paused;
    $('focus-stop').disabled = !running;
    $('focus-reset').disabled = !running;
    $('focus-hint').textContent = rt.phase === 'break'
      ? '休息一下～休息结束后会自动进入下一轮准备'
      : '专注中尽量少互动，完整完成一轮才有奖励';
  }

  function renderPet() {
    const p = state.pet;
    $('pet-name').textContent = p.name;
    $('pet-level').textContent = `Lv.${p.level}`;
    $('pet-growth').textContent = p.growth;
    $('pet-coins').textContent = p.coins;
    $('pet-affinity').textContent = p.affinity;
    for (const key of ['hunger', 'mood', 'cleanliness', 'energy']) {
      const v = p.stats[key];
      const bar = $(`bar-${key}`);
      if (bar) bar.style.width = `${v}%`;
      const val = $(`val-${key}`);
      if (val) val.textContent = v;
    }
    const lowest = Math.min(...Object.values(p.stats));
    $('pet-big').dataset.mood = lowest < 30 ? 'sad' : lowest > 70 ? 'happy' : 'neutral';

    const equipped = p.equipped || {};
    const item = (id) => (state.shop || []).find((i) => i.id === id);
    $('pet-hat').textContent = equipped.hat ? (item(equipped.hat)?.icon || '') : '';
    $('pet-collar').textContent = equipped.collar ? (item(equipped.collar)?.icon || '') : '';
    $('pet-toy').textContent = equipped.toy ? (item(equipped.toy)?.icon || '') : '';
    if (window.PetAvatar) window.PetAvatar.setAccessories('pet-avatar-host', equipped, state.shop || []);
    $('pet-big').style.filter = equipped.background === 'night' ? 'hue-rotate(-25deg) brightness(.92)' : '';
  }

  function renderShop() {
    $('shop-coins').textContent = state.pet.coins;
    const owned = state.pet.owned || [];
    const equipped = state.pet.equipped || {};
    $('shop-grid').innerHTML = (state.shop || []).map((item) => {
      const has = owned.includes(item.id);
      const on = equipped[item.slot] === item.id;
      const btn = !has
        ? `<button class="btn small primary" data-shop="buy" data-id="${item.id}">购买</button>`
        : on
          ? `<button class="btn small" data-shop="unequip" data-id="${item.id}">已穿戴</button>`
          : `<button class="btn small" data-shop="equip" data-id="${item.id}">穿戴</button>`;
      const slotName = { hat: '帽子', collar: '项圈', toy: '玩具', background: '背景', accessory: '饰品' }[item.slot] || '装饰';
      return `<div class="shop-item ${on ? 'equipped' : ''}">
        <div class="item-icon">${item.icon}</div>
        <div class="item-name">${escapeHtml(item.name)}</div>
        <div class="item-desc">${escapeHtml(item.desc)}<br>${slotName}</div>
        <div class="item-foot"><span class="price">${has ? '已拥有' : `<svg class="icon"><use href="#i-coin"></use></svg>${item.price}`}</span>${btn}</div>
      </div>`;
    }).join('');
  }

  function renderSettings() {
    $('set-notify').checked = !!state.settings.notify;
    $('set-sound').checked = !!state.settings.sound;
    $('set-autostart').checked = !!state.settings.autostart;
    $('set-theme').checked = state.settings.theme === 'dark';
    document.body.dataset.theme = state.settings.theme || 'light';
    $('set-opacity').value = Math.round((state.settings.petOpacity || 0.92) * 100);
    $('set-opacity-val').textContent = `${$('set-opacity').value}%`;
    $('set-scale').value = Math.round((state.settings.petScale || 1) * 100);
    $('set-scale-val').textContent = `${$('set-scale').value}%`;
  }

  // ---------- 弹窗 ----------
  function openTaskModal(task) {
    editingId = task ? task.id : null;
    $('modal-title').textContent = task ? '编辑任务' : '新建任务';
    $('f-title').value = task ? task.title : '';
    $('f-note').value = task ? (task.note || '') : '';
    $('f-due').value = task ? toLocalInput(task.dueDate) : '';
    $('f-remind').value = task ? toLocalInput(task.remindAt) : '';
    $('f-priority').value = task ? task.priority : 'medium';
    $('f-repeat').value = task ? task.repeat : 'none';
    $('f-tags').value = task ? (task.tags || []).join(',') : '';
    $('task-modal').classList.remove('hidden');
    setTimeout(() => $('f-title').focus(), 30);
  }

  function closeTaskModal() {
    $('task-modal').classList.add('hidden');
    editingId = null;
  }

  // ---------- 事件 ----------
  function bind() {
    $('nav').addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-item');
      if (!btn) return;
      currentView = btn.dataset.view;
      document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n === btn));
      document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
      const map = {
        today: 'view-tasks', done: 'view-tasks', all: 'view-tasks',
        focus: 'view-focus', pet: 'view-pet', shop: 'view-shop', settings: 'view-settings'
      };
      $(map[currentView]).classList.remove('hidden');
      filter = 'all';
      document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.filter === 'all'));
      render();
    });

    $('quick-filters').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      filter = chip.dataset.filter;
      document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderTasks();
    });

    $('btn-add').addEventListener('click', () => openTaskModal(null));
    $('modal-close').addEventListener('click', closeTaskModal);
    $('modal-cancel').addEventListener('click', closeTaskModal);
    $('task-modal').addEventListener('click', (e) => {
      if (e.target === $('task-modal')) closeTaskModal();
    });

    $('task-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        title: $('f-title').value.trim(),
        note: $('f-note').value.trim(),
        dueDate: toISO($('f-due').value),
        remindAt: toISO($('f-remind').value),
        priority: $('f-priority').value,
        repeat: $('f-repeat').value,
        tags: $('f-tags').value.split(/[,，]/).map((s) => s.trim()).filter(Boolean)
      };
      if (editingId) await api.task.update(editingId, payload);
      else await api.task.add(payload);
      closeTaskModal();
    });

    $('task-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-op]');
      if (!btn) return;
      const id = btn.dataset.id;
      if (btn.dataset.op === 'complete') return;
      if (btn.dataset.op === 'edit') {
        const task = state.tasks.find((t) => t.id === id);
        if (task) openTaskModal(task);
      } else if (btn.dataset.op === 'delete') {
        if (confirm('确定删除这个任务吗？')) await api.task.remove(id);
      }
    });

    $('task-list').addEventListener('change', async (e) => {
      const box = e.target.closest('[data-op="complete"]');
      if (!box) return;
      const rect = box.getBoundingClientRect();
      await api.task.complete(box.dataset.id);
      showPointsPop(rect.left + rect.width / 2, rect.top, '+10');
    });

    $('focus-start').addEventListener('click', () => api.focus.start(
      Number($('work-min').value), Number($('break-min').value)
    ));
    $('focus-pause').addEventListener('click', () => api.focus.pause());
    $('focus-resume').addEventListener('click', () => api.focus.resume());
    $('focus-stop').addEventListener('click', () => api.focus.stop());
    $('focus-reset').addEventListener('click', () => api.focus.reset());
    $('celebrate-close').addEventListener('click', () => $('celebrate').classList.add('hidden'));

    $('pet-big').addEventListener('click', async () => {
      const res = await api.pet.interact('pet');
      if (res.ok) playPetMode('pet', 1600);
    });
    document.querySelectorAll('.pet-quick button').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await api.pet.interact(btn.dataset.act);
        if (res.ok) playPetMode(btn.dataset.act, btn.dataset.act === 'walk' ? 2600 : 2000);
        else showToast(res.text, 'pet');
      });
    });
    $('pet-rename').addEventListener('click', async () => {
      const name = $('pet-name-input').value.trim();
      if (!name) return;
      await api.pet.rename(name);
      $('pet-name-input').value = '';
    });

    $('shop-grid').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-shop]');
      if (!btn) return;
      const op = btn.dataset.shop;
      const res = op === 'buy' ? await api.shop.buy(btn.dataset.id)
        : op === 'equip' ? await api.shop.equip(btn.dataset.id)
        : await api.shop.unequip(btn.dataset.id);
      showToast(res.text, 'pet');
    });

    $('set-notify').addEventListener('change', (e) => api.settings.set('notify', e.target.checked));
    $('set-sound').addEventListener('change', (e) => api.settings.set('sound', e.target.checked));
    $('set-autostart').addEventListener('change', (e) => api.app.autostart(e.target.checked));
    $('set-theme').addEventListener('change', (e) => api.settings.set('theme', e.target.checked ? 'dark' : 'light'));
    $('set-opacity').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      $('set-opacity-val').textContent = `${v}%`;
      api.win.setPetOpacity(v / 100);
      api.settings.set('petOpacity', v / 100);
    });
    $('set-scale').addEventListener('change', (e) => {
      const v = Number(e.target.value);
      $('set-scale-val').textContent = `${v}%`;
      api.win.setPetScale(v / 100);
      api.settings.set('petScale', v / 100);
    });
    $('btn-reset').addEventListener('click', async () => {
      const ok = await api.app.resetData();
      if (ok) showToast('数据已清空，重新开始吧', 'pet');
    });

    $('btn-toggle-pet').addEventListener('click', () => api.win.togglePet());
    $('btn-toggle-widget').addEventListener('click', () => api.win.toggleWidget());

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('task-modal').classList.contains('hidden')) closeTaskModal();
        else $('celebrate').classList.add('hidden');
      }
    });
  }

  function subscribe() {
    api.on('state', (s) => { state = s; render(); });
    api.on('focus-tick', (rt) => updateRing(rt));
    api.on('toast', (data) => showToast(data.text, data.type));
    api.on('pet-feedback', (data) => {
      $('pet-bubble').textContent = data.text;
      playPetMode(data.action, data.action === 'walk' ? 2600 : 2000);
    });
    api.on('pet-hint', (data) => { $('pet-bubble').textContent = data.text; });
    api.on('celebrate', (data) => { showCelebrate(data); });
    api.on('break-complete', () => playTone('break'));
  }

  async function init() {
    bind();
    subscribe();
    if (window.PetAvatar) {
      window.PetAvatar.mount('pet-avatar-host');
      window.PetAvatar.mount('celebrate-pet');
    }
    state = await api.getState();
    render();
    setInterval(() => { if (currentView === 'today' || currentView === 'all') renderTasks(); }, 30000);
  }

  init();
})();
