(() => {
  'use strict';

  const storageKey = 'xzblin-clicker-v1';
  const scoreElement = document.getElementById('score');
  const perSecondElement = document.getElementById('per-second');
  const clickButton = document.getElementById('click-button');
  const clickPowerElement = document.getElementById('click-power');
  const totalClicksElement = document.getElementById('total-clicks');
  const resetButton = document.getElementById('reset-button');
  const upgradeButtons = document.querySelectorAll('[data-upgrade]');
  const upgradeConfig = {
    click: { baseCost: 15, multiplier: 1.5 },
    auto: { baseCost: 100, multiplier: 1.15 }
  };
  const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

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
    state.score += getClickPower();
    state.totalClicks += 1;
    saveState();
    render();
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
  });

  resetButton.addEventListener('click', () => {
    if (window.confirm('Сбросить весь прогресс?')) {
      state = createDefaultState();
      saveState();
      render();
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

  render();
})();
