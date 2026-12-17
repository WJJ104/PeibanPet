'use strict';

(function () {
  const $ = (id) => document.getElementById(id);
  const api = window.api;
  let state = null;

  function render() {
    if (!state) return;
    document.body.dataset.theme = state.settings.theme || 'light';
    const pending = state.tasks.filter((t) => !t.completed);
    $('w-pending').textContent = pending.length;
    $('w-points').textContent = state.points.today;

    const next = pending
      .slice()
      .sort((a, b) => {
        const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return ad - bd;
      })[0];

    $('w-task').textContent = next ? next.title : '暂无待办，休息一下吧';
    if (next && next.dueDate) {
      const d = new Date(next.dueDate);
      const diff = d.getTime() - Date.now();
      const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      $('w-due').textContent = diff < 0 ? `${hm} · 已逾期` : `${hm} · 还剩 ${Math.max(1, Math.ceil(diff / 60000))} 分钟`;
    } else {
      $('w-due').textContent = next ? '未设置截止时间' : '';
    }

    const rt = state.focus.runtime || { phase: 'idle', remainingMs: 0, totalMs: 0 };
    if (rt.phase === 'work' || rt.phase === 'break') {
      const sec = Math.ceil((rt.remainingMs || 0) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      $('w-timer').textContent = `${rt.phase === 'work' ? '专注' : '休息'} ${mm}:${ss}${rt.paused ? '（暂停）' : ''}`;
      const pct = rt.totalMs ? Math.max(0, Math.min(100, ((rt.totalMs - rt.remainingMs) / rt.totalMs) * 100)) : 0;
      $('w-focus-bar').style.width = `${pct}%`;
    } else {
      $('w-timer').textContent = '未开始';
      $('w-focus-bar').style.width = '0%';
    }

    const p = state.pet;
    const lowest = Math.min(...Object.values(p.stats));
    $('w-pet-avatar').dataset.mood = lowest < 30 ? 'sad' : lowest > 70 ? 'happy' : 'neutral';
    $('w-pet-status').textContent = `${p.name} · ${lowest < 30 ? '需要照顾' : lowest > 70 ? '心情不错' : '状态一般'}`;
    $('w-level').textContent = `Lv.${p.level}`;
    if (window.PetAvatar) window.PetAvatar.setAccessories('w-pet-avatar', p.equipped, state.shop || []);
  }

  function bind() {
    $('open').addEventListener('click', () => api.win.showMain());
    $('collapse').addEventListener('click', () => {
      $('widget').classList.add('hidden');
      $('collapsed').classList.remove('hidden');
    });
    $('collapsed').addEventListener('click', () => {
      $('collapsed').classList.add('hidden');
      $('widget').classList.remove('hidden');
    });
    $('widget').addEventListener('dblclick', (e) => {
      if (!e.target.closest('button')) api.win.showMain();
    });
  }

  async function init() {
    bind();
    if (window.PetAvatar) window.PetAvatar.mount('w-pet-avatar');
    api.on('state', (s) => { state = s; render(); });
    api.on('celebrate', () => {
      $('w-pet-avatar').dataset.mode = 'happy';
      setTimeout(() => { $('w-pet-avatar').dataset.mode = 'idle'; }, 2400);
    });
    state = await api.getState();
    render();
    setInterval(async () => {
      if (!state) return;
      state = await api.getState();
      render();
    }, 1000);
  }

  init();
})();
