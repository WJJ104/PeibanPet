'use strict';

(function () {
  const $ = (id) => document.getElementById(id);
  const api = window.api;
  let state = null;
  let bubbleTimer = null;
  let modeTimer = null;

  function showBubble(text) {
    if (!text) return;
    const bubble = $('bubble');
    bubble.textContent = text;
    bubble.classList.remove('hidden');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.add('hidden'), 5000);
  }

  function playMode(mode, duration = 1800) {
    const avatar = $('avatar');
    if (!avatar) return;
    clearTimeout(modeTimer);
    avatar.dataset.mode = mode || 'idle';
    modeTimer = setTimeout(() => { avatar.dataset.mode = 'idle'; }, duration);
  }

  function render() {
    if (!state) return;
    const p = state.pet;
    document.body.dataset.theme = state.settings.theme || 'light';
    const scale = Math.min(2, Math.max(0.5, state.settings.petScale || 1));
    $('wrap').style.transform = `scale(${scale})`;
    $('label').textContent = `${p.name} Lv.${p.level}`;
    $('mini').textContent = `心情 ${p.stats.mood} · 饱食 ${p.stats.hunger} · 体力 ${p.stats.energy}`;

    const lowest = Math.min(...Object.values(p.stats));
    $('avatar').dataset.mood = lowest < 30 ? 'sad' : lowest > 70 ? 'happy' : 'neutral';

    const item = (id) => (state.shop || []).find((i) => i.id === id);
    $('hat').textContent = p.equipped.hat ? (item(p.equipped.hat)?.icon || '') : '';
    $('collar').textContent = p.equipped.collar ? (item(p.equipped.collar)?.icon || '') : '';
    if (window.PetAvatar) window.PetAvatar.setAccessories('pet-avatar-host', p.equipped, state.shop || []);
  }

  function bind() {
    $('avatar').addEventListener('click', async () => {
      const res = await api.pet.interact('pet');
      if (res.ok) playMode('pet', 1600);
      if (res.text) showBubble(res.text);
    });

    document.querySelectorAll('.tools button[data-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await api.pet.interact(btn.dataset.act);
        if (res.ok) playMode(btn.dataset.act, btn.dataset.act === 'walk' ? 2600 : 2000);
        if (res.text) showBubble(res.text);
      });
    });

    $('open').addEventListener('click', () => api.win.showMain());
    $('collapse').addEventListener('click', () => {
      $('wrap').classList.add('hidden');
      $('collapsed').classList.remove('hidden');
    });
    $('collapsed').addEventListener('click', () => {
      $('collapsed').classList.add('hidden');
      $('wrap').classList.remove('hidden');
    });
  }

  function subscribe() {
    api.on('state', (s) => { state = s; render(); });
    api.on('toast', (data) => showBubble(data.text));
    api.on('pet-feedback', (data) => showBubble(data.text));
    api.on('pet-hint', (data) => showBubble(data.text));
    api.on('celebrate', () => {
      playMode('happy', 2600);
      showBubble('专注完成！我陪你一起庆祝');
    });
  }

  async function init() {
    bind();
    subscribe();
    if (window.PetAvatar) window.PetAvatar.mount('pet-avatar-host');
    state = await api.getState();
    render();
    setTimeout(() => showBubble('点我摸摸头，或者给我喂点好吃的～'), 800);
  }

  init();
})();
