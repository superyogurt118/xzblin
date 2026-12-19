(() => {
  'use strict';

  const storageKey = 'xzblin-clicker-v1';
  const soundStorageKey = 'xzblin-clicker-sound';
  const scoreElement = document.getElementById('score');
  const perSecondElement = document.getElementById('per-second');
  const clickButton = document.getElementById('click-button');
  const clickPowerElement = document.getElementById('click-power');
  const totalClicksElement = document.getElementById('total-clicks');
  const resetButton = document.getElementById('reset-button');
  const soundToggle = document.getElementById('sound-toggle');
  const soundIcon = document.getElementById('sound-icon');
  const effectsLayer = document.getElementById('effects-layer');
  const floatText = document.getElementById('float-text');
  const upgradeButtons = document.querySelectorAll('[data-upgrade]');
  const upgradeConfig = {
    click: { baseCost: 15, multiplier: 1.5 },
    auto: { baseCost: 100, multiplier: 1.15 }
  };
  const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

  let audioContext = null;
  let soundEnabled = loadSoundPreference();

  function createDefaultState() {
    return {
      score: 0,
      totalClicks: 0,
      levels: { click: 0, auto: 0 }
    };
  }

  function isNonNegativeNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  }

  function isNonNegativeInteger(value) {
    return Number.isInteger(value) && value >= 0;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || typeof saved !== 'object') {
        return createDefaultState();
      }
      return {
        score: isNonNegativeNumber(saved.score) ? saved.score : 0,
        totalClicks: isNonNegativeInteger(saved.totalClicks) ? saved.totalClicks : 0,
        levels: {
          click: saved.levels && isNonNegativeInteger(saved.levels.click) ? saved.levels.click : 0,
          auto: saved.levels && isNonNegativeInteger(saved.levels.auto) ? saved.levels.auto : 0
        }
      };
    } catch {
      return createDefaultState();
    }
  }

  function loadSoundPreference() {
    try {
      return localStorage.getItem(soundStorageKey) !== 'off';
    } catch {
      return true;
    }
  }

  function saveSoundPreference() {
    try {
      localStorage.setItem(soundStorageKey, soundEnabled ? 'on' : 'off');
    } catch {
      return;
    }
  }

  let state = loadState();

  function getClickPower() {
    return 1 + state.levels.click;
  }

  function getAutoPerSecond() {
    return state.levels.auto;
  }

  function getUpgradeCost(id) {
    const config = upgradeConfig[id];
    return Math.floor(config.baseCost * config.multiplier ** state.levels[id]);
  }

  function formatNumber(value) {
    return numberFormatter.format(value);
  }

  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      return;
    }
  }

  function getAudioContext() {
    if (!soundEnabled) {
      return null;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }
    if (!audioContext) {
      audioContext = new AudioContextClass();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    return audioContext;
  }

  function playTone(frequency, duration, type, volume, delay = 0) {
    const context = getAudioContext();
    if (!context) {
      return;
    }
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function playClickSound() {
    playTone(440 + Math.random() * 120, 0.08, 'triangle', 0.05);
  }

  function playUpgradeSound() {
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      playTone(frequency, 0.12, 'sine', 0.07, index * 0.07);
    });
  }

  function playResetSound() {
    [392, 329.63, 261.63].forEach((frequency, index) => {
      playTone(frequency, 0.12, 'sine', 0.06, index * 0.08);
    });
  }

  function renderSoundToggle() {
    const label = soundEnabled ? 'Выключить звук' : 'Включить звук';
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', label);
    soundToggle.title = label;
    soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
  }

  function restartAnimation(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  function render() {
    scoreElement.textContent = formatNumber(Math.floor(state.score));
    perSecondElement.textContent = `В секунду: ${formatNumber(getAutoPerSecond())}`;
    clickPowerElement.textContent = `+${formatNumber(getClickPower())}`;
    totalClicksElement.textContent = `Всего нажатий: ${formatNumber(state.totalClicks)}`;

    upgradeButtons.forEach((button) => {
      const id = button.dataset.upgrade;
      const cost = getUpgradeCost(id);
      button.querySelector('[data-level]').textContent = `Уровень ${state.levels[id]}`;
      button.querySelector('[data-cost]').textContent = formatNumber(cost);
      button.disabled = state.score < cost;
    });
  }

  clickButton.addEventListener('click', () => {
    const amount = getClickPower();
    state.score += amount;
    state.totalClicks += 1;
    saveState();
    render();
    playClickSound();
    floatText.textContent = `+${formatNumber(amount)}`;
    restartAnimation(effectsLayer, 'burst');
    restartAnimation(scoreElement, 'score-bump');
  });

  document.querySelector('.upgrade-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-upgrade]');
    if (!button || button.disabled) {
      return;
    }
    const id = button.dataset.upgrade;
    const cost = getUpgradeCost(id);
    if (state.score < cost) {
      return;
    }
    state.score -= cost;
    state.levels[id] += 1;
    saveState();
    render();
    playUpgradeSound();
    restartAnimation(button, 'purchased');
  });

  resetButton.addEventListener('click', () => {
    if (window.confirm('Сбросить весь прогресс?')) {
      state = createDefaultState();
      saveState();
      render();
      playResetSound();
      restartAnimation(scoreElement, 'score-bump');
    }
  });

  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    saveSoundPreference();
    renderSoundToggle();
    if (soundEnabled) {
      playTone(660, 0.1, 'sine', 0.06);
    }
  });

  let lastTick = Date.now();
  let lastSave = Date.now();

  window.setInterval(() => {
    const now = Date.now();
    const elapsedSeconds = (now - lastTick) / 1000;
    lastTick = now;

    if (getAutoPerSecond() > 0 && elapsedSeconds > 0) {
      state.score += getAutoPerSecond() * elapsedSeconds;
      render();
    }

    if (now - lastSave >= 5000) {
      saveState();
      lastSave = now;
    }
  }, 100);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      saveState();
    }
  });

  window.addEventListener('beforeunload', saveState);

  renderSoundToggle();
  render();
})();
